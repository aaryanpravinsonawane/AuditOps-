from typing import Any, Literal, Optional
from pydantic import BaseModel, Field, field_validator


AuditFlagSource = Literal["RULE_ENGINE", "AI_CLAUSE_AUDIT"]
AuditFlagType = Literal[
    "MATH_ERROR",
    "DUPLICATE",
    "PO_EXCEEDED",
    "GST_INVALID",
    "CONTRACT_VIOLATION",
]
SeverityLevel = Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"]
InvoiceStatus = Literal[
    "PENDING",
    "AUTO_APPROVED_READY",
    "NEEDS_REVIEW",
    "APPROVED",
    "REJECTED",
]
ReviewAction = Literal["APPROVED", "REJECTED", "CLARIFICATION_REQUESTED"]


class LineItem(BaseModel):
    description: str = Field(..., description="Line item description from the invoice")
    quantity: float = Field(..., description="Numeric quantity billed")
    unit_price: float = Field(..., description="Unit price per quantity before tax")
    tax_rate: float = Field(0.0, description="GST/tax rate percentage for the item (e.g., 18.0)")
    line_total: float = Field(..., description="Printed line total amount for this row")


class ExtractedInvoice(BaseModel):
    vendor_name: str = Field(..., description="Legal name of the vendor issuing the invoice")
    gstin: Optional[str] = Field(None, description="15-character Indian GSTIN printed on the invoice")
    invoice_number: str = Field(..., description="Invoice number/identifier")
    invoice_date: Optional[str] = Field(None, description="Invoice date in YYYY-MM-DD format")
    due_date: Optional[str] = Field(None, description="Payment due date in YYYY-MM-DD format")
    payment_terms: Optional[str] = Field(None, description="Payment terms text, e.g. Net-30 Days")
    line_items: list[LineItem] = Field(default_factory=list, description="Extracted invoice line items")
    subtotal: float = Field(0.0, description="Subtotal before GST/taxes")
    gst_amount: float = Field(0.0, description="Total GST/tax amount printed on the invoice")
    grand_total: float = Field(0.0, description="Final payable grand total printed on the invoice")


class AuditFlag(BaseModel):
    source: AuditFlagSource
    flag_type: AuditFlagType
    severity: SeverityLevel
    description: str
    evidence_quote: Optional[str] = None


class ClauseAuditFinding(BaseModel):
    severity: SeverityLevel = Field(..., description="Violation severity: CRITICAL, HIGH, MEDIUM, or LOW")
    description: str = Field(..., description="Clear explanation of how the invoice violates the contract clause")
    evidence_quote: str = Field(..., description="Exact verbatim quote from the invoice or contract proving the violation")


class ClauseAuditResult(BaseModel):
    violations: list[ClauseAuditFinding] = Field(
        default_factory=list,
        description="List of contract clause violations found. Empty if compliant.",
    )


class ReviewRequest(BaseModel):
    reviewer_email: str = Field(..., min_length=3, description="Email of the Finance Manager reviewing the invoice")
    action: ReviewAction
    comment: str = Field(..., min_length=3, description="Mandatory audit justification comment")

    @field_validator("reviewer_email", "comment")
    @classmethod
    def must_not_be_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Field cannot be empty or whitespace")
        return stripped


class PORecord(BaseModel):
    id: str
    po_number: str
    vendor_name: str
    vendor_gstin: str
    max_amount: float
    payment_terms: str
    contract_text: str
    file_url: Optional[str] = None
    created_at: Optional[str] = None


class AuditResponse(BaseModel):
    invoice: dict[str, Any]
    flags: list[dict[str, Any]]
    po: Optional[dict[str, Any]] = None
    duplicate_short_circuited: bool = False
    extraction_mode: Literal["TEXT_PYMUPDF", "MULTIMODAL_GEMINI"] = "TEXT_PYMUPDF"
    audit_duration_ms: int


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120, description="Organization / company name")
    industry: str = Field(..., min_length=2, description="Industry vertical")
    email: str = Field(..., min_length=5, description="Work email for login")
    password: str = Field(..., min_length=6, description="Account password")

    @field_validator("name", "industry", "email")
    @classmethod
    def strip_required(cls, value: str) -> str:
        s = value.strip()
        if not s:
            raise ValueError("Field cannot be blank")
        return s


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5)
    password: str = Field(..., min_length=1)

    @field_validator("email")
    @classmethod
    def strip_email(cls, value: str) -> str:
        return value.strip().lower()


class CreatePORequest(BaseModel):
    po_number: str = Field(..., min_length=3, max_length=40)
    vendor_name: str = Field(..., min_length=2, max_length=140)
    vendor_gstin: str = Field(..., min_length=15, max_length=15)
    max_amount: float = Field(..., gt=0)
    payment_terms: str = Field(default="Net-30 Days", min_length=2)
    contract_text: str = Field(..., min_length=10)
