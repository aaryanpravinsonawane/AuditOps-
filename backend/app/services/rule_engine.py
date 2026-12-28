import re
from typing import Optional

from app.schemas import AuditFlag, ExtractedInvoice, InvoiceStatus


GSTIN_REGEX = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$")
PO_TOLERANCE_RATIO = 0.02
MATH_TOLERANCE_INR = 1.0

SEVERITY_WEIGHTS = {
    "CRITICAL": 40,
    "HIGH": 25,
    "MEDIUM": 15,
    "LOW": 5,
}


def format_inr(amount: float) -> str:
    """Format numeric value cleanly as INR."""
    return f"INR {amount:,.2f}"


def check_math_accuracy(extracted: ExtractedInvoice) -> list[AuditFlag]:
    """Verify line-item multiplication and grand total arithmetic with zero hallucination."""
    flags: list[AuditFlag] = []
    line_sum = 0.0
    bad_lines: list[str] = []

    for item in extracted.line_items:
        expected_line = round(item.quantity * item.unit_price, 2)
        actual_line = round(item.line_total, 2)
        line_sum += actual_line
        if abs(expected_line - actual_line) > MATH_TOLERANCE_INR:
            bad_lines.append(
                f"'{item.description}': {item.quantity:g} x {item.unit_price:,.2f} "
                f"= {expected_line:,.2f}, printed {actual_line:,.2f}"
            )

    if bad_lines:
        flags.append(
            AuditFlag(
                source="RULE_ENGINE",
                flag_type="MATH_ERROR",
                severity="CRITICAL",
                description=(
                    f"Line-item arithmetic mismatch detected on {len(bad_lines)} row(s): "
                    + "; ".join(bad_lines)
                ),
                evidence_quote=bad_lines[0],
            )
        )

    expected_grand = round(line_sum + extracted.gst_amount, 2)
    actual_grand = round(extracted.grand_total, 2)
    if extracted.line_items and abs(expected_grand - actual_grand) > MATH_TOLERANCE_INR:
        delta = actual_grand - expected_grand
        flags.append(
            AuditFlag(
                source="RULE_ENGINE",
                flag_type="MATH_ERROR",
                severity="CRITICAL",
                description=(
                    f"Grand total mismatch: sum(line_items) ({format_inr(line_sum)}) + "
                    f"GST ({format_inr(extracted.gst_amount)}) = {format_inr(expected_grand)}, "
                    f"but invoice states {format_inr(actual_grand)} "
                    f"(variance: {format_inr(abs(delta))})."
                ),
                evidence_quote=(
                    f"Computed: {format_inr(expected_grand)} | Printed: {format_inr(actual_grand)}"
                ),
            )
        )

    return flags


def check_duplicate(
    extracted: ExtractedInvoice,
    existing_invoice: Optional[dict],
) -> list[AuditFlag]:
    if not existing_invoice:
        return []

    existing_id = str(existing_invoice.get("id", ""))[:8]
    existing_date = existing_invoice.get("created_at") or "earlier submission"
    return [
        AuditFlag(
            source="RULE_ENGINE",
            flag_type="DUPLICATE",
            severity="CRITICAL",
            description=(
                f"Duplicate invoice detected: '{extracted.invoice_number}' from "
                f"'{extracted.vendor_name}' already exists in the audit ledger "
                f"(ref #{existing_id}, status: {existing_invoice.get('status')}). "
                "AI contract clause audit skipped to prevent duplicate processing."
            ),
            evidence_quote=(
                f"Invoice #{extracted.invoice_number} | Vendor: {extracted.vendor_name} | "
                f"Prior record: {existing_date}"
            ),
        )
    ]


def check_gstin(extracted: ExtractedInvoice) -> list[AuditFlag]:
    raw_gstin = (extracted.gstin or "").strip().upper()
    if not raw_gstin:
        return [
            AuditFlag(
                source="RULE_ENGINE",
                flag_type="GST_INVALID",
                severity="HIGH",
                description="Missing Indian GSTIN on vendor tax invoice.",
                evidence_quote="GSTIN field is blank or unreadable.",
            )
        ]

    if not GSTIN_REGEX.match(raw_gstin):
        return [
            AuditFlag(
                source="RULE_ENGINE",
                flag_type="GST_INVALID",
                severity="HIGH",
                description=(
                    f"Invalid 15-character Indian GSTIN format: '{raw_gstin}'. "
                    "Expected standard pattern [2 digits][5 letters][4 digits][1 letter][1-9A-Z][Z][0-9A-Z]."
                ),
                evidence_quote=f"Extracted GSTIN: {raw_gstin}",
            )
        ]

    return []


def check_po_cap(
    extracted: ExtractedInvoice,
    po_number: str,
    po_max_amount: float,
) -> list[AuditFlag]:
    if po_max_amount <= 0:
        return []

    tolerance_limit = round(po_max_amount * (1 + PO_TOLERANCE_RATIO), 2)
    grand_total = round(extracted.grand_total, 2)

    if grand_total > tolerance_limit:
        overbilled = round(grand_total - po_max_amount, 2)
        overage_pct = (overbilled / po_max_amount) * 100
        severity = "CRITICAL" if overage_pct > 10.0 else "HIGH"
        return [
            AuditFlag(
                source="RULE_ENGINE",
                flag_type="PO_EXCEEDED",
                severity=severity,
                description=(
                    f"Invoice exceeds PO {po_number} budget cap ({format_inr(po_max_amount)}, "
                    f"2% tolerance ceiling: {format_inr(tolerance_limit)}) by "
                    f"{format_inr(overbilled)} ({overage_pct:.1f}% above cap)."
                ),
                evidence_quote=(
                    f"Billed: {format_inr(grand_total)} | PO Cap: {format_inr(po_max_amount)} | "
                    f"Overbilled: {format_inr(overbilled)}"
                ),
            )
        ]

    return []


def run_rule_checks(
    extracted: ExtractedInvoice,
    po_number: str,
    po_max_amount: float,
    existing_duplicate: Optional[dict] = None,
) -> tuple[list[AuditFlag], bool]:
    """Run all deterministic Python audit rules. Returns (flags, is_duplicate)."""
    flags: list[AuditFlag] = []
    flags.extend(check_math_accuracy(extracted))

    dup_flags = check_duplicate(extracted, existing_duplicate)
    is_duplicate = len(dup_flags) > 0
    flags.extend(dup_flags)

    flags.extend(check_gstin(extracted))
    flags.extend(check_po_cap(extracted, po_number, po_max_amount))

    return flags, is_duplicate


def compute_risk_and_status(flags: list[AuditFlag]) -> tuple[int, InvoiceStatus]:
    """Compute bounded 0-100 risk score and workflow status from collected audit flags."""
    if not flags:
        return 0, "AUTO_APPROVED_READY"

    score = sum(SEVERITY_WEIGHTS.get(flag.severity, 5) for flag in flags)
    return min(score, 100), "NEEDS_REVIEW"
