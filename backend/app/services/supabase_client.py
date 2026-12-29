import re
import uuid
from datetime import datetime, timezone
from functools import lru_cache
from typing import Any, Optional

from fastapi import HTTPException
from supabase import Client, create_client

from app.config import get_settings


def _sanitize_filename(filename: str) -> str:
    safe = re.sub(r"[^A-Za-z0-9._-]+", "_", filename or "invoice.pdf")
    return safe.strip("_") or "invoice.pdf"


@lru_cache
def get_supabase_client() -> Client:
    settings = get_settings()
    if not settings.supabase_configured:
        raise HTTPException(
            status_code=503,
            detail=(
                "Supabase is not configured. Set SUPABASE_URL and SUPABASE_KEY "
                "in backend/.env and run database/schema.sql."
            ),
        )
    return create_client(settings.supabase_url, settings.supabase_key)


def upload_document(file_bytes: bytes, filename: str, content_type: str) -> str:
    """Upload raw invoice bytes to Supabase Storage `documents` bucket and return public URL."""
    settings = get_settings()
    client = get_supabase_client()
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    storage_path = f"invoices/{stamp}_{uuid.uuid4().hex[:8]}_{_sanitize_filename(filename)}"

    try:
        client.storage.from_(settings.supabase_bucket).upload(
            path=storage_path,
            file=file_bytes,
            file_options={
                "content-type": content_type or "application/octet-stream",
                "upsert": "false",
            },
        )
        public_url = client.storage.from_(settings.supabase_bucket).get_public_url(storage_path)
        if isinstance(public_url, dict):
            return (
                public_url.get("publicUrl")
                or public_url.get("data", {}).get("publicUrl", "")
            )
        return str(public_url)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to upload file to Supabase Storage bucket '{settings.supabase_bucket}': {exc}",
        ) from exc


# ---------- Organizations (Multi-Tenant Auth) ----------

def get_org_by_email(email: str) -> Optional[dict[str, Any]]:
    client = get_supabase_client()
    res = client.table("organizations").select("*").eq("email", email.strip().lower()).limit(1).execute()
    return res.data[0] if res.data else None


def get_org_by_id(org_id: str) -> Optional[dict[str, Any]]:
    client = get_supabase_client()
    res = client.table("organizations").select("*").eq("id", org_id).limit(1).execute()
    return res.data[0] if res.data else None


def create_organization(payload: dict[str, Any]) -> dict[str, Any]:
    client = get_supabase_client()
    res = client.table("organizations").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Failed to create organization workspace.")
    return res.data[0]


# ---------- Purchase Orders ----------

def list_pos(org_id: Optional[str] = None) -> list[dict[str, Any]]:
    client = get_supabase_client()
    query = client.table("contracts_pos").select("*").order("created_at", desc=True)
    if org_id:
        query = query.eq("org_id", org_id)
    res = query.execute()
    return res.data or []


def get_po_by_id(po_id: str, org_id: Optional[str] = None) -> Optional[dict[str, Any]]:
    client = get_supabase_client()
    query = client.table("contracts_pos").select("*").eq("id", po_id)
    if org_id:
        query = query.eq("org_id", org_id)
    res = query.limit(1).execute()
    return res.data[0] if res.data else None


def create_po(payload: dict[str, Any]) -> dict[str, Any]:
    client = get_supabase_client()
    res = client.table("contracts_pos").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Failed to create Purchase Order.")
    return res.data[0]


# ---------- Invoices & Audit Flags ----------

def find_duplicate_invoice(
    invoice_number: str,
    vendor_name: str,
    org_id: Optional[str] = None,
) -> Optional[dict[str, Any]]:
    """Case-insensitive duplicate lookup scoped within the organization."""
    if not invoice_number or not vendor_name:
        return None
    inv_norm = invoice_number.strip().lower()
    ven_norm = vendor_name.strip().lower()
    client = get_supabase_client()
    query = (
        client.table("invoices")
        .select("id, invoice_number, vendor_name, grand_total, status, created_at, org_id")
        .ilike("invoice_number", invoice_number.strip())
    )
    if org_id:
        query = query.eq("org_id", org_id)
    res = query.execute()
    for row in res.data or []:
        existing_inv = (row.get("invoice_number") or "").strip().lower()
        existing_ven = (row.get("vendor_name") or "").strip().lower()
        if existing_inv == inv_norm and existing_ven == ven_norm:
            return row
    return None


def create_invoice_with_flags(
    invoice_payload: dict[str, Any],
    flags_payload: list[dict[str, Any]],
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    client = get_supabase_client()
    inv_res = client.table("invoices").insert(invoice_payload).execute()
    if not inv_res.data:
        raise HTTPException(status_code=500, detail="Failed to save invoice record in Supabase.")
    invoice_row = inv_res.data[0]

    saved_flags: list[dict[str, Any]] = []
    if flags_payload:
        rows_to_insert = [{**flag, "invoice_id": invoice_row["id"]} for flag in flags_payload]
        flag_res = client.table("audit_flags").insert(rows_to_insert).execute()
        saved_flags = flag_res.data or rows_to_insert

    return invoice_row, saved_flags


def _derive_month(row: dict[str, Any]) -> str:
    m = row.get("audit_month")
    if m and isinstance(m, str) and len(m) >= 7:
        return m[:7]
    for field in ("invoice_date", "created_at"):
        val = str(row.get(field) or "")
        if len(val) >= 7 and val[4] == "-":
            return val[:7]
    return datetime.now(timezone.utc).strftime("%Y-%m")


def list_invoices(
    status: Optional[str] = None,
    org_id: Optional[str] = None,
    month: Optional[str] = None,
) -> list[dict[str, Any]]:
    client = get_supabase_client()
    query = (
        client.table("invoices")
        .select("*, audit_flags(*), contracts_pos(po_number, vendor_name, vendor_gstin, max_amount, payment_terms)")
        .order("created_at", desc=True)
    )
    if org_id:
        query = query.eq("org_id", org_id)
    if status and status.upper() != "ALL":
        query = query.eq("status", status.upper())
    res = query.execute()
    rows = res.data or []
    if month and month.upper() != "ALL":
        rows = [r for r in rows if _derive_month(r) == month]
    return rows


def get_invoice_detail(invoice_id: str, org_id: Optional[str] = None) -> Optional[dict[str, Any]]:
    client = get_supabase_client()
    query = (
        client.table("invoices")
        .select(
            "*, audit_flags(*), audit_logs(*), contracts_pos(id, po_number, vendor_name, vendor_gstin, max_amount, payment_terms, contract_text)"
        )
        .eq("id", invoice_id)
    )
    if org_id:
        query = query.eq("org_id", org_id)
    res = query.limit(1).execute()
    if not res.data:
        return None
    record = res.data[0]
    if record.get("audit_logs"):
        record["audit_logs"] = sorted(
            record["audit_logs"],
            key=lambda x: x.get("created_at", ""),
            reverse=True,
        )
    return record


def record_review(
    invoice_id: str,
    reviewer_email: str,
    action: str,
    comment: str,
    org_id: Optional[str] = None,
) -> dict[str, Any]:
    client = get_supabase_client()
    query = client.table("invoices").select("id, status, org_id").eq("id", invoice_id)
    if org_id:
        query = query.eq("org_id", org_id)
    existing = query.limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail=f"Invoice {invoice_id} not found in this workspace.")

    status_map = {
        "APPROVED": "APPROVED",
        "REJECTED": "REJECTED",
        "CLARIFICATION_REQUESTED": "NEEDS_REVIEW",
    }
    new_status = status_map[action]

    log_payload: dict[str, Any] = {
        "invoice_id": invoice_id,
        "reviewer_email": reviewer_email,
        "action": action,
        "comment": comment,
    }
    if org_id:
        log_payload["org_id"] = org_id

    log_res = client.table("audit_logs").insert(log_payload).execute()
    log_row = log_res.data[0] if log_res.data else {}

    inv_res = (
        client.table("invoices")
        .update({"status": new_status})
        .eq("id", invoice_id)
        .execute()
    )
    inv_row = inv_res.data[0] if inv_res.data else {"id": invoice_id, "status": new_status}

    return {"invoice": inv_row, "audit_log": log_row}


def list_audit_logs(
    search: Optional[str] = None,
    org_id: Optional[str] = None,
    month: Optional[str] = None,
) -> list[dict[str, Any]]:
    client = get_supabase_client()
    query = (
        client.table("audit_logs")
        .select("*, invoices(invoice_number, vendor_name, grand_total, status, audit_month, invoice_date, created_at)")
        .order("created_at", desc=True)
    )
    if org_id:
        query = query.eq("org_id", org_id)
    res = query.execute()
    logs = res.data or []

    if month and month.upper() != "ALL":
        logs = [
            row
            for row in logs
            if _derive_month(row.get("invoices") or {"created_at": row.get("created_at")}) == month
        ]

    if not search:
        return logs

    needle = search.strip().lower()
    filtered = []
    for row in logs:
        inv = row.get("invoices") or {}
        haystack = " ".join(
            [
                str(row.get("reviewer_email") or ""),
                str(row.get("action") or ""),
                str(row.get("comment") or ""),
                str(inv.get("invoice_number") or ""),
                str(inv.get("vendor_name") or ""),
            ]
        ).lower()
        if needle in haystack:
            filtered.append(row)
    return filtered
