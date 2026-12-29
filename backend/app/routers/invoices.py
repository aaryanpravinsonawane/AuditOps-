import re
import time
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from app.schemas import AuditResponse, CreatePORequest, ReviewRequest
from app.services import ai_extractor, auth_service, pdf_parser, rule_engine, supabase_client


router = APIRouter(prefix="/api", tags=["Invoices & POs"])

MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024  # 15 MB
ALLOWED_EXTENSIONS = (".pdf", ".png", ".jpg", ".jpeg", ".webp")
ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _normalize_date(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    cleaned = value.strip()
    return cleaned if ISO_DATE_RE.match(cleaned) else None


def _resolve_audit_month(invoice_date: Optional[str]) -> str:
    if invoice_date and ISO_DATE_RE.match(invoice_date):
        return invoice_date[:7]
    return datetime.now(timezone.utc).strftime("%Y-%m")


@router.get("/pos")
def get_purchase_orders(current_org: dict = Depends(auth_service.get_current_org)):
    return supabase_client.list_pos(org_id=current_org["id"])


@router.post("/pos")
def create_purchase_order(
    payload: CreatePORequest,
    current_org: dict = Depends(auth_service.get_current_org),
):
    return supabase_client.create_po(
        {
            "org_id": current_org["id"],
            "po_number": payload.po_number.strip().upper(),
            "vendor_name": payload.vendor_name.strip(),
            "vendor_gstin": payload.vendor_gstin.strip().upper(),
            "max_amount": round(float(payload.max_amount), 2),
            "payment_terms": payload.payment_terms.strip(),
            "contract_text": payload.contract_text.strip(),
            "file_url": None,
        }
    )


def _run_audit_pipeline(
    file_bytes: bytes,
    filename: str,
    content_type: str,
    po_id: str,
    org_id: str,
    started_at: float,
) -> AuditResponse | JSONResponse:
    po = supabase_client.get_po_by_id(po_id, org_id=org_id)
    if not po:
        raise HTTPException(
            status_code=404,
            detail=f"Purchase Order '{po_id}' not found in your organization workspace.",
        )

    # Step 1: Upload raw invoice to Supabase Storage `documents` bucket
    file_url = supabase_client.upload_document(
        file_bytes=file_bytes,
        filename=filename,
        content_type=content_type or "application/pdf",
    )

    # Step 2: Parse via PyMuPDF (or fall back to Gemini multimodal for scanned/image docs)
    try:
        parsed = pdf_parser.parse_document(
            file_bytes=file_bytes,
            filename=filename,
            content_type=content_type or "",
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    extraction_mode = "MULTIMODAL_GEMINI" if parsed.is_scanned_or_image else "TEXT_PYMUPDF"

    # Step 3: Gemini Structured Output extraction
    try:
        extracted = ai_extractor.extract_invoice_data(parsed)
    except ai_extractor.GeminiRateLimitError as exc:
        return JSONResponse(
            status_code=429,
            content={
                "error": "RATE_LIMIT_EXCEEDED",
                "detail": str(exc),
                "retry_after_seconds": 15,
            },
        )

    # Step 4: Pure Python deterministic Rule Engine + tenant-scoped duplicate lookup
    existing_dup = supabase_client.find_duplicate_invoice(
        invoice_number=extracted.invoice_number,
        vendor_name=extracted.vendor_name,
        org_id=org_id,
    )
    rule_flags, is_duplicate = rule_engine.run_rule_checks(
        extracted=extracted,
        po_number=str(po.get("po_number", "")),
        po_max_amount=float(po.get("max_amount", 0.0)),
        existing_duplicate=existing_dup,
    )

    # Step 5: Semantic AI Contract Clause Audit (skip on duplicate to save LLM quota)
    clause_flags = []
    if not is_duplicate:
        try:
            clause_flags = ai_extractor.audit_contract_clauses(
                extracted=extracted,
                contract_text=str(po.get("contract_text", "")),
                po_payment_terms=str(po.get("payment_terms", "")),
                po_max_amount=float(po.get("max_amount", 0.0)),
            )
        except ai_extractor.GeminiRateLimitError as exc:
            return JSONResponse(
                status_code=429,
                content={
                    "error": "RATE_LIMIT_EXCEEDED",
                    "detail": str(exc),
                    "retry_after_seconds": 15,
                },
            )

    # Step 6: Compute risk score, workflow status & persist in Supabase
    all_flags = rule_flags + clause_flags
    risk_score, status = rule_engine.compute_risk_and_status(all_flags)
    audit_duration_ms = int((time.perf_counter() - started_at) * 1000)
    normalized_inv_date = _normalize_date(extracted.invoice_date)

    invoice_payload = {
        "org_id": org_id,
        "po_id": po["id"],
        "invoice_number": extracted.invoice_number,
        "vendor_name": extracted.vendor_name,
        "gstin": (extracted.gstin or "").strip().upper() or None,
        "invoice_date": normalized_inv_date,
        "due_date": _normalize_date(extracted.due_date),
        "audit_month": _resolve_audit_month(normalized_inv_date),
        "grand_total": round(float(extracted.grand_total), 2),
        "extracted_json": extracted.model_dump(),
        "risk_score": risk_score,
        "status": status,
        "file_url": file_url,
        "audit_duration_ms": audit_duration_ms,
    }
    flags_payload = [flag.model_dump() for flag in all_flags]

    saved_invoice, saved_flags = supabase_client.create_invoice_with_flags(
        invoice_payload=invoice_payload,
        flags_payload=flags_payload,
    )

    return AuditResponse(
        invoice=saved_invoice,
        flags=saved_flags,
        po=po,
        duplicate_short_circuited=is_duplicate,
        extraction_mode=extraction_mode,
        audit_duration_ms=audit_duration_ms,
    )


@router.post("/invoices/audit", response_model=AuditResponse)
async def audit_invoice(
    file: UploadFile = File(...),
    po_id: str = Form(...),
    current_org: dict = Depends(auth_service.get_current_org),
):
    started_at = time.perf_counter()

    filename = file.filename or "invoice.pdf"
    if not filename.lower().endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Upload a PDF, PNG, JPG, JPEG, or WEBP invoice.",
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(file_bytes) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds 15 MB limit.")

    return await run_in_threadpool(
        _run_audit_pipeline,
        file_bytes,
        filename,
        file.content_type or "application/pdf",
        po_id,
        current_org["id"],
        started_at,
    )


@router.get("/invoices")
def list_invoices(
    status: Optional[str] = Query(None),
    month: Optional[str] = Query(None),
    current_org: dict = Depends(auth_service.get_current_org),
):
    return supabase_client.list_invoices(
        status=status,
        org_id=current_org["id"],
        month=month,
    )


@router.get("/invoices/{invoice_id}")
def get_invoice(
    invoice_id: str,
    current_org: dict = Depends(auth_service.get_current_org),
):
    detail = supabase_client.get_invoice_detail(invoice_id, org_id=current_org["id"])
    if not detail:
        raise HTTPException(status_code=404, detail=f"Invoice '{invoice_id}' not found.")
    return detail


@router.post("/invoices/{invoice_id}/review")
def submit_review(
    invoice_id: str,
    payload: ReviewRequest,
    current_org: dict = Depends(auth_service.get_current_org),
):
    return supabase_client.record_review(
        invoice_id=invoice_id,
        reviewer_email=payload.reviewer_email,
        action=payload.action,
        comment=payload.comment,
        org_id=current_org["id"],
    )


@router.get("/audit-logs")
def get_audit_logs(
    search: Optional[str] = Query(None),
    month: Optional[str] = Query(None),
    current_org: dict = Depends(auth_service.get_current_org),
):
    return supabase_client.list_audit_logs(
        search=search,
        org_id=current_org["id"],
        month=month,
    )
