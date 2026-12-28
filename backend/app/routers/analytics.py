from collections import Counter
from fastapi import APIRouter

from app.services import supabase_client


router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/summary")
def get_analytics_summary():
    invoices = supabase_client.list_invoices()
    total_audited = len(invoices)

    status_counts: Counter[str] = Counter()
    flag_type_counts: Counter[str] = Counter()
    flagged_count = 0
    total_duration_ms = 0
    duration_samples = 0

    po_overage_inr = 0.0
    duplicate_blocked_inr = 0.0

    for inv in invoices:
        status = inv.get("status") or "PENDING"
        status_counts[status] += 1

        duration = inv.get("audit_duration_ms")
        if isinstance(duration, (int, float)) and duration > 0:
            total_duration_ms += duration
            duration_samples += 1

        flags = inv.get("audit_flags") or []
        if flags or status in ("NEEDS_REVIEW", "REJECTED"):
            flagged_count += 1

        has_duplicate = False
        has_po_exceeded = False
        for flag in flags:
            ftype = flag.get("flag_type") or "UNKNOWN"
            flag_type_counts[ftype] += 1
            if ftype == "DUPLICATE":
                has_duplicate = True
            if ftype == "PO_EXCEEDED":
                has_po_exceeded = True

        grand_total = float(inv.get("grand_total") or 0.0)
        po = inv.get("contracts_pos") or {}
        po_max = float(po.get("max_amount") or 0.0)

        if status != "APPROVED":
            if has_duplicate:
                duplicate_blocked_inr += grand_total
            elif has_po_exceeded and po_max > 0 and grand_total > po_max:
                po_overage_inr += grand_total - po_max

    overbilling_blocked_inr = round(po_overage_inr + duplicate_blocked_inr, 2)
    flagged_ratio = round((flagged_count / total_audited) * 100, 1) if total_audited else 0.0
    avg_audit_time_ms = int(round(total_duration_ms / duration_samples)) if duration_samples else 0

    status_labels = [
        ("AUTO_APPROVED_READY", "Auto-Ready"),
        ("APPROVED", "Approved"),
        ("NEEDS_REVIEW", "Needs Review"),
        ("REJECTED", "Rejected"),
        ("PENDING", "Pending"),
    ]
    status_breakdown = [
        {"status": key, "name": label, "value": int(status_counts.get(key, 0))}
        for key, label in status_labels
        if status_counts.get(key, 0) > 0
    ]

    ordered_flag_types = [
        "MATH_ERROR",
        "DUPLICATE",
        "PO_EXCEEDED",
        "GST_INVALID",
        "CONTRACT_VIOLATION",
    ]
    flags_by_type = [
        {
            "type": ftype.replace("_", " ").title(),
            "flag_type": ftype,
            "count": int(flag_type_counts.get(ftype, 0)),
        }
        for ftype in ordered_flag_types
    ]

    risk_trend = [
        {
            "label": inv.get("invoice_number") or f"INV-{idx + 1}",
            "risk_score": int(inv.get("risk_score") or 0),
            "grand_total": float(inv.get("grand_total") or 0.0),
            "status": inv.get("status") or "PENDING",
        }
        for idx, inv in enumerate(reversed(invoices[:10]))
    ]

    return {
        "total_audited": total_audited,
        "overbilling_blocked_inr": overbilling_blocked_inr,
        "po_overage_inr": round(po_overage_inr, 2),
        "duplicate_blocked_inr": round(duplicate_blocked_inr, 2),
        "flagged_count": flagged_count,
        "flagged_ratio": flagged_ratio,
        "avg_audit_time_ms": avg_audit_time_ms,
        "status_breakdown": status_breakdown,
        "flags_by_type": flags_by_type,
        "risk_trend": risk_trend,
        "recent_invoices": invoices[:5],
    }
