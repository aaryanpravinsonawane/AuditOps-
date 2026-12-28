"""Generate 3 realistic Indian B2B tax invoice PDFs for AuditOps demo & viva testing."""

from pathlib import Path
from fpdf import FPDF


OUTPUT_DIR = Path(__file__).resolve().parent

COMPANY = {
    "name": "Apex Cloud & Infra Solutions Pvt Ltd",
    "address": "Tower B, 9th Floor, Bandra-Kurla Complex, Mumbai 400051, Maharashtra, India",
    "gstin": "27AABCA1234F1Z5",
    "email": "billing@apexcloudinfra.in",
    "phone": "+91 22 4890 1120",
}

BILL_TO = {
    "name": "Meridian Enterprise Systems India Pvt Ltd",
    "address": "Plot 42, Hinjawadi IT Park Phase 2, Pune 411057, Maharashtra, India",
    "gstin": "27AADCM9876K1Z2",
}


class InvoicePDF(FPDF):
    def footer(self):
        self.set_y(-15)
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(110, 118, 132)
        self.cell(
            0,
            10,
            "Computer-generated Indian GST Tax Invoice | Subject to Pune/Mumbai Jurisdiction | Sample Demo Document",
            align="C",
        )


def render_invoice(
    filename: str,
    invoice_number: str,
    po_number: str,
    invoice_date: str,
    due_date: str,
    payment_terms: str,
    items: list[tuple[str, str, int, float, float, float]],
    subtotal: float,
    gst_rate_label: str,
    gst_amount: float,
    grand_total: float,
    notes: str,
    accent_rgb: tuple[int, int, int] = (15, 23, 42),
) -> Path:
    pdf = InvoicePDF()
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.add_page()

    # Header band
    pdf.set_fill_color(*accent_rgb)
    pdf.rect(0, 0, 210, 34, style="F")

    pdf.set_xy(12, 8)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 16)
    pdf.cell(125, 8, COMPANY["name"], new_x="RIGHT", new_y="TOP")

    pdf.set_font("Helvetica", "B", 14)
    pdf.cell(61, 8, "TAX INVOICE", align="R", new_x="LMARGIN", new_y="NEXT")

    pdf.set_x(12)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(210, 220, 235)
    pdf.cell(125, 5, COMPANY["address"], new_x="RIGHT", new_y="TOP")
    pdf.cell(61, 5, f"Invoice No: {invoice_number}", align="R", new_x="LMARGIN", new_y="NEXT")

    pdf.set_x(12)
    pdf.cell(125, 5, f"GSTIN: {COMPANY['gstin']}  |  {COMPANY['email']}", new_x="RIGHT", new_y="TOP")
    pdf.cell(61, 5, f"PO Reference: {po_number}", align="R", new_x="LMARGIN", new_y="NEXT")

    pdf.ln(14)

    # Bill To & Invoice Metadata cards
    pdf.set_text_color(30, 41, 59)
    y_top = pdf.get_y()

    pdf.set_fill_color(241, 245, 249)
    pdf.rect(12, y_top, 92, 32, style="F")
    pdf.rect(108, y_top, 90, 32, style="F")

    pdf.set_xy(16, y_top + 4)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(71, 85, 105)
    pdf.cell(84, 5, "BILL TO", new_x="LMARGIN", new_y="NEXT")

    pdf.set_x(16)
    pdf.set_font("Helvetica", "B", 9.5)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(84, 5, BILL_TO["name"], new_x="LMARGIN", new_y="NEXT")

    pdf.set_x(16)
    pdf.set_font("Helvetica", "", 8)
    pdf.multi_cell(84, 4.2, f"{BILL_TO['address']}\nGSTIN: {BILL_TO['gstin']}")

    # Metadata right card
    meta_rows = [
        ("Invoice Date:", invoice_date),
        ("Due Date:", due_date),
        ("Payment Terms:", payment_terms),
        ("Vendor GSTIN:", COMPANY["gstin"]),
        ("Currency:", "INR (Indian Rupee)"),
    ]
    pdf.set_xy(112, y_top + 4)
    for label, val in meta_rows:
        pdf.set_x(112)
        pdf.set_font("Helvetica", "B", 8.5)
        pdf.set_text_color(71, 85, 105)
        pdf.cell(32, 4.8, label)
        pdf.set_font("Helvetica", "", 8.5)
        pdf.set_text_color(15, 23, 42)
        pdf.cell(50, 4.8, val, align="R", new_x="LMARGIN", new_y="NEXT")

    pdf.set_y(y_top + 42)

    # Line items table header
    col_widths = [82, 20, 14, 24, 18, 28]
    headers = ["Description", "SAC/HSN", "Qty", "Unit Price", "GST %", "Line Total"]

    pdf.set_fill_color(30, 41, 59)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 8.5)
    for w, h in zip(col_widths, headers):
        align = "L" if h == "Description" else "C" if h in ("SAC/HSN", "Qty", "GST %") else "R"
        pdf.cell(w, 9, h, border=0, align=align, fill=True)
    pdf.ln()

    # Table rows
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(15, 23, 42)
    for idx, (desc, hsn, qty, unit_price, tax_rate, line_total) in enumerate(items):
        fill = idx % 2 == 1
        pdf.set_fill_color(248, 250, 252)
        pdf.cell(col_widths[0], 9, desc, border="B", align="L", fill=fill)
        pdf.cell(col_widths[1], 9, hsn, border="B", align="C", fill=fill)
        pdf.cell(col_widths[2], 9, str(qty), border="B", align="C", fill=fill)
        pdf.cell(col_widths[3], 9, f"{unit_price:,.2f}", border="B", align="R", fill=fill)
        pdf.cell(col_widths[4], 9, f"{tax_rate:.0f}%", border="B", align="C", fill=fill)
        pdf.cell(col_widths[5], 9, f"{line_total:,.2f}", border="B", align="R", fill=fill)
        pdf.ln()

    pdf.ln(8)

    # Summary box aligned right
    summary_x = 122
    pdf.set_xy(summary_x, pdf.get_y())
    pdf.set_font("Helvetica", "", 9.5)
    pdf.set_text_color(51, 65, 85)
    pdf.cell(42, 7, "Subtotal (INR):", align="L")
    pdf.cell(34, 7, f"{subtotal:,.2f}", align="R", new_x="LMARGIN", new_y="NEXT")

    pdf.set_x(summary_x)
    pdf.cell(42, 7, f"{gst_rate_label}:", align="L")
    pdf.cell(34, 7, f"{gst_amount:,.2f}", align="R", new_x="LMARGIN", new_y="NEXT")

    pdf.set_x(summary_x)
    pdf.set_fill_color(*accent_rgb)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 10.5)
    pdf.cell(42, 10, "Grand Total (INR):", align="L", fill=True)
    pdf.cell(34, 10, f"{grand_total:,.2f}", align="R", fill=True, new_x="LMARGIN", new_y="NEXT")

    pdf.ln(14)

    # Notes & Bank section
    pdf.set_fill_color(248, 250, 252)
    pdf.set_draw_color(203, 213, 225)
    notes_y = pdf.get_y()
    pdf.rect(12, notes_y, 186, 26, style="DF")

    pdf.set_xy(16, notes_y + 4)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(71, 85, 105)
    pdf.cell(178, 5, "TERMS & BILLING NOTES", new_x="LMARGIN", new_y="NEXT")

    pdf.set_x(16)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(30, 41, 59)
    pdf.multi_cell(178, 4.6, notes)

    pdf.ln(12)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(71, 85, 105)
    pdf.cell(100, 5, "Bank: HDFC Bank Ltd | A/C: 50200044112299 | IFSC: HDFC0000123")
    pdf.set_font("Helvetica", "B", 9)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(86, 5, "For Apex Cloud & Infra Solutions Pvt Ltd", align="R", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(8)
    pdf.set_font("Helvetica", "I", 8.5)
    pdf.set_text_color(100, 116, 139)
    pdf.cell(186, 5, "Authorized Signatory", align="R")

    out_path = OUTPUT_DIR / filename
    pdf.output(str(out_path))
    return out_path


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Clean compliant invoice -> Expected: AUTO_APPROVED_READY (Low Risk / Green)
    clean_path = render_invoice(
        filename="01_clean_invoice.pdf",
        invoice_number="INV-2026-101",
        po_number="PO-2026-04",
        invoice_date="2026-11-10",
        due_date="2026-12-10",
        payment_terms="Net-30 Days",
        items=[
            ("Cloud Compute Cluster (Mumbai Region)", "998315", 2, 30000.00, 18.0, 60000.00),
            ("Managed PostgreSQL & Automated Backups", "998315", 1, 25000.00, 18.0, 25000.00),
            ("Dedicated VPC & WAF Security Add-on", "998313", 1, 15000.00, 18.0, 15000.00),
        ],
        subtotal=100000.00,
        gst_rate_label="GST (18% IGST/CGST+SGST)",
        gst_amount=18000.00,
        grand_total=118000.00,
        notes=(
            "1. Payment terms strictly Net-30 Days from invoice date as per PO-2026-04.\n"
            "2. No express shipping, convenience fees, or unapproved surcharges applied.\n"
            "3. All services delivered within the approved PO budget."
        ),
        accent_rgb=(15, 76, 92),
    )

    # 2. Overbilled + Contract Clause Violation -> Expected: PO_EXCEEDED + CONTRACT_VIOLATION
    violation_path = render_invoice(
        filename="02_overbilled_clause_violation.pdf",
        invoice_number="INV-2026-102",
        po_number="PO-2026-04",
        invoice_date="2026-11-15",
        due_date="2026-11-22",
        payment_terms="Net-7 Days",
        items=[
            ("Cloud Compute Cluster & Peak Scaling", "998315", 2, 45000.00, 18.0, 90000.00),
            ("Enterprise Storage & CDN Bandwidth", "998315", 1, 37372.88, 18.0, 37372.88),
            ("Express Shipping & Emergency Surcharge", "996812", 1, 15000.00, 18.0, 15000.00),
        ],
        subtotal=142372.88,
        gst_rate_label="GST (18%)",
        gst_amount=25627.12,
        grand_total=168000.00,
        notes=(
            "1. Payment Terms revised to Net-7 Days (expedited settlement required).\n"
            "2. Includes INR 15,000.00 Express Shipping & Emergency Surcharge for priority rollout.\n"
            "3. Late payment attracts 2% monthly interest beyond 7 days."
        ),
        accent_rgb=(127, 29, 29),
    )

    # 3. Duplicate invoice # + intentional math mismatch -> Expected: DUPLICATE + MATH_ERROR
    duplicate_path = render_invoice(
        filename="03_duplicate_math_error.pdf",
        invoice_number="INV-2026-101",
        po_number="PO-2026-04",
        invoice_date="2026-11-18",
        due_date="2026-12-18",
        payment_terms="Net-30 Days",
        items=[
            ("Cloud Compute Cluster (Mumbai Region)", "998315", 2, 30000.00, 18.0, 60000.00),
            ("Managed PostgreSQL & Automated Backups", "998315", 1, 25000.00, 18.0, 25000.00),
            ("Dedicated VPC & WAF Security Add-on", "998313", 1, 15000.00, 18.0, 15000.00),
        ],
        subtotal=100000.00,
        gst_rate_label="GST (18% IGST/CGST+SGST)",
        gst_amount=18000.00,
        grand_total=132500.00,  # Intentional math error (+INR 14,500 over actual 118,000)
        notes=(
            "1. Resubmitted copy of INV-2026-101 for accounts payable processing.\n"
            "2. Payment terms Net-30 Days from invoice date.\n"
            "3. Verify total payable before wire release."
        ),
        accent_rgb=(120, 53, 15),
    )

    for path in (clean_path, violation_path, duplicate_path):
        print(f"Generated: {path} ({path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
