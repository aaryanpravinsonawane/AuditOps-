"""Generate 3 brand-new realistic Indian B2B GST invoice PDFs across Manufacturing, Healthcare & IT."""

from pathlib import Path
from fpdf import FPDF


OUTPUT_DIR = Path(__file__).resolve().parent


class DemoInvoicePDF(FPDF):
    def footer(self):
        self.set_y(-14)
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(110, 118, 132)
        self.cell(0, 10, "Computer-generated Indian GST Tax Invoice | AuditOps Multi-Industry Demo Document", align="C")


def build_pdf(
    filename: str,
    vendor: dict,
    bill_to: dict,
    invoice_number: str,
    po_number: str,
    invoice_date: str,
    due_date: str,
    payment_terms: str,
    items: list[tuple[str, str, int, float, float, float]],
    subtotal: float,
    gst_label: str,
    gst_amount: float,
    grand_total: float,
    notes: str,
    accent: tuple[int, int, int],
) -> Path:
    pdf = DemoInvoicePDF()
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.add_page()

    pdf.set_fill_color(*accent)
    pdf.rect(0, 0, 210, 34, style="F")

    pdf.set_xy(12, 8)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 15)
    pdf.cell(125, 8, vendor["name"], new_x="RIGHT", new_y="TOP")
    pdf.set_font("Helvetica", "B", 13)
    pdf.cell(61, 8, "TAX INVOICE", align="R", new_x="LMARGIN", new_y="NEXT")

    pdf.set_x(12)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(220, 226, 235)
    pdf.cell(125, 5, vendor["address"], new_x="RIGHT", new_y="TOP")
    pdf.cell(61, 5, f"Invoice No: {invoice_number}", align="R", new_x="LMARGIN", new_y="NEXT")

    pdf.set_x(12)
    pdf.cell(125, 5, f"GSTIN: {vendor['gstin']}  |  {vendor['email']}", new_x="RIGHT", new_y="TOP")
    pdf.cell(61, 5, f"PO Reference: {po_number}", align="R", new_x="LMARGIN", new_y="NEXT")

    pdf.ln(14)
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
    pdf.cell(84, 5, bill_to["name"], new_x="LMARGIN", new_y="NEXT")
    pdf.set_x(16)
    pdf.set_font("Helvetica", "", 8)
    pdf.multi_cell(84, 4.2, f"{bill_to['address']}\nGSTIN: {bill_to['gstin']}")

    meta_rows = [
        ("Invoice Date:", invoice_date),
        ("Due Date:", due_date),
        ("Payment Terms:", payment_terms),
        ("Vendor GSTIN:", vendor["gstin"]),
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

    col_w = [82, 20, 14, 24, 18, 28]
    headers = ["Description", "HSN/SAC", "Qty", "Unit Price", "GST %", "Line Total"]
    pdf.set_fill_color(24, 24, 27)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 8.5)
    for w, h in zip(col_w, headers):
        align = "L" if h == "Description" else "C" if h in ("HSN/SAC", "Qty", "GST %") else "R"
        pdf.cell(w, 9, h, align=align, fill=True)
    pdf.ln()

    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(15, 23, 42)
    for i, (desc, hsn, qty, unit, tax, total) in enumerate(items):
        fill = i % 2 == 1
        pdf.set_fill_color(248, 250, 252)
        pdf.cell(col_w[0], 9, desc, border="B", align="L", fill=fill)
        pdf.cell(col_w[1], 9, hsn, border="B", align="C", fill=fill)
        pdf.cell(col_w[2], 9, str(qty), border="B", align="C", fill=fill)
        pdf.cell(col_w[3], 9, f"{unit:,.2f}", border="B", align="R", fill=fill)
        pdf.cell(col_w[4], 9, f"{tax:.0f}%", border="B", align="C", fill=fill)
        pdf.cell(col_w[5], 9, f"{total:,.2f}", border="B", align="R", fill=fill)
        pdf.ln()

    pdf.ln(8)
    sx = 122
    pdf.set_xy(sx, pdf.get_y())
    pdf.set_font("Helvetica", "", 9.5)
    pdf.set_text_color(51, 65, 85)
    pdf.cell(42, 7, "Subtotal (INR):", align="L")
    pdf.cell(34, 7, f"{subtotal:,.2f}", align="R", new_x="LMARGIN", new_y="NEXT")

    pdf.set_x(sx)
    pdf.cell(42, 7, f"{gst_label}:", align="L")
    pdf.cell(34, 7, f"{gst_amount:,.2f}", align="R", new_x="LMARGIN", new_y="NEXT")

    pdf.set_x(sx)
    pdf.set_fill_color(*accent)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 10.5)
    pdf.cell(42, 10, "Grand Total (INR):", align="L", fill=True)
    pdf.cell(34, 10, f"{grand_total:,.2f}", align="R", fill=True, new_x="LMARGIN", new_y="NEXT")

    pdf.ln(14)
    ny = pdf.get_y()
    pdf.set_fill_color(248, 250, 252)
    pdf.set_draw_color(203, 213, 225)
    pdf.rect(12, ny, 186, 26, style="DF")
    pdf.set_xy(16, ny + 4)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(71, 85, 105)
    pdf.cell(178, 5, "TERMS & BILLING NOTES", new_x="LMARGIN", new_y="NEXT")
    pdf.set_x(16)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(30, 41, 59)
    pdf.multi_cell(178, 4.6, notes)

    out_path = OUTPUT_DIR / filename
    pdf.output(str(out_path))
    return out_path


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    # 4. Manufacturing Portal Violation (Nov 2026) -> PO_EXCEEDED + CONTRACT_VIOLATION
    p1 = build_pdf(
        filename="04_mfg_steel_violation.pdf",
        vendor={
            "name": "Kalyani Industrial Alloys Pvt Ltd",
            "address": "MIDC Chakan Phase III, Pune 410501, Maharashtra, India",
            "gstin": "27AABCK5678M1Z9",
            "email": "accounts@kalyanialloys.in",
        },
        bill_to={
            "name": "Bharat Steel & Precision Works",
            "address": "Sector 8, Pimpri Industrial Area, Pune 411018, Maharashtra",
            "gstin": "27AABCB4411P1Z4",
        },
        invoice_number="MFG-INV-2026-201",
        po_number="PO-MFG-2026-01",
        invoice_date="2026-11-12",
        due_date="2026-11-27",
        payment_terms="Net-15 Days",
        items=[
            ("Cold-Rolled Steel Coils (Grade 304)", "7219", 4, 55000.00, 18.0, 220000.00),
            ("Precision Alloy Machined Brackets", "7326", 10, 7000.00, 18.0, 70000.00),
            ("Emergency Air-Freight & Demurrage Surcharge", "9965", 1, 25000.00, 18.0, 25000.00),
        ],
        subtotal=315000.00,
        gst_label="GST (18%)",
        gst_amount=56700.00,
        grand_total=371700.00,
        notes=(
            "1. Payment terms shortened to Net-15 Days from invoice date.\n"
            "2. Emergency Air-Freight & Demurrage Surcharge applied due to rush dispatch.\n"
            "3. All material delivered to Chakan plant gate #2."
        ),
        accent=(146, 64, 14),
    )

    # 5. Healthcare Portal Clean Invoice (Oct 2026) -> AUTO_APPROVED_READY (Risk 0)
    p2 = build_pdf(
        filename="05_healthcare_clean.pdf",
        vendor={
            "name": "MedLine BioSupply India Pvt Ltd",
            "address": "GIDC Makarpura, Vadodara 390010, Gujarat, India",
            "gstin": "27AABCM9012H1Z3",
            "email": "billing@medlinebiosupply.in",
        },
        bill_to={
            "name": "ApexCare Diagnostics India",
            "address": "Baner Road, Near Balewadi High Street, Pune 411045, Maharashtra",
            "gstin": "27AABCA9922D1Z8",
        },
        invoice_number="HLT-INV-2026-301",
        po_number="PO-HLT-2026-01",
        invoice_date="2026-10-20",
        due_date="2026-11-19",
        payment_terms="Net-30 Days",
        items=[
            ("Hematology Reagent Kits (Batch #ML-884)", "3822", 10, 10000.00, 12.0, 100000.00),
            ("Sterile Diagnostic Test Cartridges", "3822", 20, 3500.00, 12.0, 70000.00),
        ],
        subtotal=170000.00,
        gst_label="GST (12%)",
        gst_amount=20400.00,
        grand_total=190400.00,
        notes=(
            "1. Payment terms strictly Net-30 Days from invoice verification as per PO-HLT-2026-01.\n"
            "2. No rush cold-chain fees, repackaging charges, or emergency surcharges billed.\n"
            "3. Standard refrigerated transport included."
        ),
        accent=(17, 94, 89),
    )

    # 6. IT & Cloud Portal Invalid GSTIN (Nov 2026) -> GST_INVALID
    p3 = build_pdf(
        filename="06_it_invalid_gstin.pdf",
        vendor={
            "name": "Apex Cloud & Infra Solutions Pvt Ltd",
            "address": "Tower B, 9th Floor, BKC, Mumbai 400051, Maharashtra, India",
            "gstin": "27INVALID1234Z9",
            "email": "billing@apexcloudinfra.in",
        },
        bill_to={
            "name": "Meridian Enterprise Systems",
            "address": "Plot 42, Hinjawadi IT Park Phase 2, Pune 411057, Maharashtra",
            "gstin": "27AADCM9876K1Z2",
        },
        invoice_number="INV-2026-404",
        po_number="PO-2026-04",
        invoice_date="2026-11-25",
        due_date="2026-12-25",
        payment_terms="Net-30 Days",
        items=[
            ("Kubernetes Staging Cluster (Monthly)", "998315", 2, 35000.00, 18.0, 70000.00),
            ("SSL/TLS & Observability Suite", "998315", 1, 20000.00, 18.0, 20000.00),
        ],
        subtotal=90000.00,
        gst_label="GST (18%)",
        gst_amount=16200.00,
        grand_total=106200.00,
        notes=(
            "1. Payment terms Net-30 Days as per PO-2026-04.\n"
            "2. Note: Vendor GSTIN field contains a formatting typo for AuditOps regex demo."
        ),
        accent=(63, 63, 70),
    )

    for p in (p1, p2, p3):
        print(f"Generated: {p} ({p.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
