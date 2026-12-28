from functools import lru_cache
import json
from typing import Any

from fastapi import HTTPException
from google import genai
from google.genai import types
from google.genai.errors import APIError

from app.config import get_settings
from app.schemas import AuditFlag, ClauseAuditResult, ExtractedInvoice
from app.services.pdf_parser import ParsedDocument


class GeminiRateLimitError(Exception):
    """Raised when Gemini API returns HTTP 429 or quota/rate-limit exhaustion."""


@lru_cache
def _get_genai_client() -> genai.Client:
    settings = get_settings()
    if not settings.gemini_configured:
        raise HTTPException(
            status_code=503,
            detail="Gemini API is not configured. Set GEMINI_API_KEY in backend/.env.",
        )
    return genai.Client(api_key=settings.gemini_api_key)


def _is_rate_limit_error(exc: Exception) -> bool:
    if isinstance(exc, APIError) and getattr(exc, "code", None) == 429:
        return True
    msg = str(exc).upper()
    return (
        "429" in msg
        or "RESOURCE_EXHAUSTED" in msg
        or "RATE LIMIT" in msg
        or "TOO MANY REQUESTS" in msg
        or "QUOTA EXCEEDED" in msg
    )


def _handle_gemini_exception(exc: Exception, stage: str) -> None:
    if isinstance(exc, HTTPException):
        raise exc
    if _is_rate_limit_error(exc):
        raise GeminiRateLimitError(
            f"Gemini API rate limit (HTTP 429) reached during {stage}. "
            "Please wait a few seconds and retry."
        ) from exc
    raise HTTPException(
        status_code=502,
        detail=f"Gemini API error during {stage}: {exc}",
    ) from exc


def _is_unavailable_error(exc: Exception) -> bool:
    if isinstance(exc, APIError) and getattr(exc, "code", None) in (500, 503):
        return True
    msg = str(exc).upper()
    return "503" in msg or "UNAVAILABLE" in msg or "HIGH DEMAND" in msg


def _generate_with_fallback(
    client: genai.Client,
    primary_model: str,
    contents: Any,
    config: types.GenerateContentConfig,
    stage: str,
):
    fallback_models = ["gemini-3.5-flash", "gemini-3.5-flash-lite"]
    candidates = [primary_model] + [m for m in fallback_models if m != primary_model]

    last_exc: Exception | None = None
    for idx, model_name in enumerate(candidates):
        try:
            return client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
        except Exception as exc:
            last_exc = exc
            if _is_rate_limit_error(exc):
                raise GeminiRateLimitError(
                    f"Gemini API rate limit (HTTP 429) reached during {stage}. "
                    "Please wait a few seconds and retry."
                ) from exc
            if _is_unavailable_error(exc) and idx < len(candidates) - 1:
                continue
            _handle_gemini_exception(exc, stage)

    assert last_exc is not None
    _handle_gemini_exception(last_exc, stage)


def extract_invoice_data(parsed: ParsedDocument) -> ExtractedInvoice:
    """Extract structured invoice JSON using Gemini Structured Outputs (Pydantic schema)."""
    settings = get_settings()
    client = _get_genai_client()

    prompt = (
        "You are an expert Indian Accounts Payable auditor. Extract all structured fields "
        "from this B2B vendor invoice accurately. Preserve exact printed numbers—do NOT "
        "recalculate, fix, or correct math errors, GSTIN typos, or grand totals. "
        "Return dates strictly in YYYY-MM-DD format when present. For line_items, "
        "capture every billed row including surcharges, express shipping, or convenience fees."
    )

    contents: list[Any]
    if parsed.is_scanned_or_image:
        contents = [
            types.Part.from_bytes(data=parsed.raw_bytes, mime_type=parsed.mime_type),
            prompt,
        ]
    else:
        contents = [f"{prompt}\n\n--- INVOICE TEXT ---\n{parsed.text}"]

    config = types.GenerateContentConfig(
        response_mime_type="application/json",
        response_schema=ExtractedInvoice,
        temperature=0.0,
    )

    try:
        response = _generate_with_fallback(
            client=client,
            primary_model=settings.gemini_model,
            contents=contents,
            config=config,
            stage="invoice extraction",
        )
        if getattr(response, "parsed", None) is not None:
            parsed_obj = response.parsed
            if isinstance(parsed_obj, ExtractedInvoice):
                return parsed_obj
            return ExtractedInvoice.model_validate(parsed_obj)
        return ExtractedInvoice.model_validate_json(response.text)
    except GeminiRateLimitError:
        raise
    except HTTPException:
        raise
    except Exception as exc:
        _handle_gemini_exception(exc, "invoice extraction")
        raise  # pragma: no cover


def audit_contract_clauses(
    extracted: ExtractedInvoice,
    contract_text: str,
    po_payment_terms: str,
    po_max_amount: float,
) -> list[AuditFlag]:
    """Semantically compare extracted invoice fields against PO contract clauses."""
    if not contract_text or not contract_text.strip():
        return []

    settings = get_settings()
    client = _get_genai_client()

    invoice_json = json.dumps(extracted.model_dump(), indent=2, ensure_ascii=False)
    prompt = (
        "You are a senior procurement compliance auditor. Compare the extracted vendor invoice "
        "JSON against the authoritative Purchase Order contract clauses below.\n\n"
        "RULES:\n"
        "1. Detect NON-MATH contract violations ONLY—such as payment term mismatches "
        "(e.g., Net-7 vs Net-30), prohibited/excluded line-item charges (express shipping, "
        "convenience fees, emergency surcharges, unapproved extras), or breached clause conditions.\n"
        "2. Do NOT report pure arithmetic totals, GSTIN regex validation, duplicate invoices, "
        "or raw PO budget-cap math—our deterministic Python rule engine handles those separately.\n"
        "3. For each violation, provide an accurate severity (CRITICAL, HIGH, MEDIUM, LOW), "
        "a concise business explanation, and a verbatim evidence_quote citing the invoice item/term "
        "and/or contract clause.\n"
        "4. If the invoice fully complies with all contract clauses, return an empty violations list.\n\n"
        f"--- PO PAYMENT TERMS ---\n{po_payment_terms}\n\n"
        f"--- PO MAX BUDGET (INR) ---\n{po_max_amount:.2f}\n\n"
        f"--- AUTHORITATIVE CONTRACT CLAUSES ---\n{contract_text}\n\n"
        f"--- EXTRACTED INVOICE JSON ---\n{invoice_json}"
    )

    config = types.GenerateContentConfig(
        response_mime_type="application/json",
        response_schema=ClauseAuditResult,
        temperature=0.0,
    )

    try:
        response = _generate_with_fallback(
            client=client,
            primary_model=settings.gemini_model,
            contents=prompt,
            config=config,
            stage="contract clause audit",
        )
        if getattr(response, "parsed", None) is not None:
            result = response.parsed
            if not isinstance(result, ClauseAuditResult):
                result = ClauseAuditResult.model_validate(result)
        else:
            result = ClauseAuditResult.model_validate_json(response.text)

        return [
            AuditFlag(
                source="AI_CLAUSE_AUDIT",
                flag_type="CONTRACT_VIOLATION",
                severity=finding.severity,
                description=finding.description,
                evidence_quote=finding.evidence_quote,
            )
            for finding in result.violations
        ]
    except GeminiRateLimitError:
        raise
    except HTTPException:
        raise
    except Exception as exc:
        _handle_gemini_exception(exc, "contract clause audit")
        raise  # pragma: no cover
