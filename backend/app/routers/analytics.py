from collections import Counter, defaultdict
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.services import auth_service, supabase_client


router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


def _month_label(ym: str) -> str:
    try:
        return datetime.strptime(ym, "%Y-%m").strftime("%b %Y")
    except Exception:
        return ym


def _invoice_month(inv: dict) -> str:
    m = inv.get("audit_month")
    if m and isinstance(m, str) and len(m) >= 7:
        return m[:7]
    for field in ("invoice_date", "created_at"):
        val = str(inv.get(field) or "")
        if len(val) >= 7 and val[4] == "-":
            return val[:7]
    return datetime.utcnow().strftime("%Y-%m")


@router.get("/summary")
def get_analytics_summary(
    month: Optional[str] = Query(None),
    current_org: dict = Depends(auth_service.get_current_org),
):
    all_invoices = supabase_client.list_invoices(org_id=current_org["id"])

    # Compute available months and full monthly breakdown across all org invoices
    monthly_stats: dict[str, dict] = defaultdict(
        lambda: {"month": "", "label": "", "audited": 0, "flagged": 0, "spend_inr": 0.0, "blocked_inr": 0.0}
    )
    for inv in all_invoices:
        ym = _invoice_month(inv)
        bucket = monthly_stats[ym]
        bucket["month"] = ym
        bucket["label"] = _month_label(ym)
        bucket["audited"] += 1

        flags = inv.get("audit_flags") or []
        status = inv.get("status") or "PENDING"
        if flags or status in ("NEEDS_REVIEW", "REJECTED"):
            bucket["flagged"] += 1

        grand_total = float(inv.get("grand_total") or 0.0)
        bucket["spend_inr"] = round(bucket["spend_inr"] + grand_total, 2)

        po = inv.get("contracts_pos") or {}
        po_max = float(po.get("max_amount") or 0.0)
        has_dup = any(f.get("flag_type") == "DUPLICATE" for f in flags)
        has_po_ex = any(f.get("flag_type") == "PO_EXCEEDED" for f in flags)
        if status != "APPROVED":
            if has_dup:
                bucket["blocked_inr"] = round(bucket["blocked_inr"] + grand_total, 2)
            elif has_po_ex and po_max > 0 and grand_total > po_max:
                bucket["blocked_inr"] = round(bucket["blocked_inr"] + (grand_total - po_max), 2)

    available_months = sorted(monthly_stats.keys(), reverse=True)
    monthly_breakdown = [monthly_stats[ym] for ym in sorted(monthly_stats.keys())]

    # Filter KPIs and detailed charts to selected month if provided
    if month and month.upper() != "ALL":
        invoices = [inv for inv in all_invoices if _invoice_month(inv) == month]
    else:
        invoices = all_invoices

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
        "selected_month": month or "ALL",
        "available_months": available_months,
        "monthly_breakdown": monthly_breakdown,
        "organization": current_org,
    }
