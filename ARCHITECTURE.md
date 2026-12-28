# AuditOps Architecture

AuditOps is an enterprise-grade B2B **Invoice & Contract Compliance Auditor** built on a **Hybrid Intelligence** design: unstructured perception and semantic clause reasoning are handled by Google Gemini, while all arithmetic, identity, tax-format, and budget enforcement run in deterministic Python.

## System Topology

```text
+-------------------------------------------------------------------------+
|                    React 19 + Vite Command Center                       |
|  Dashboard  |  Upload & Live Scan  |  Split-Screen Review  |  AuditLogs |
+------------------------------------+------------------------------------+
                                     | REST (Axios -> :8000)
+------------------------------------v------------------------------------+
|                      FastAPI Audit Orchestrator                         |
|  /api/health  /api/pos  /api/invoices/*  /api/analytics/summary         |
+---------+--------------------------+--------------------------+---------+
          |                          |                          |
+---------v---------+      +---------v---------+      +---------v---------+
| PyMuPDF + Gemini  |      | Pure Python Rule  |      | Supabase          |
| (google-genai)    |      | Engine            |      | Postgres +        |
| - Text / Vision   |      | - Line-item math  |      | Storage           |
| - JSON extraction |      | - GSTIN regex     |      | (`documents`)     |
| - Clause audit    |      | - Duplicate check |      |                   |
+-------------------+      | - 3-way PO cap    |      +-------------------+
                           | - Risk scoring    |
                           +-------------------+
```

## 6-Step Hybrid Audit Pipeline (`POST /api/invoices/audit`)

1. **Storage Ingestion**: Uploads the raw PDF/PNG/JPG file to the Supabase Storage `documents` bucket and retrieves its public `file_url`.
2. **Document Parsing**: Uses PyMuPDF (`fitz`) to extract text quickly from digital PDFs. When extracted text is empty (scanned PDFs or images), raw bytes + MIME type are routed directly to Gemini multimodal input.
3. **Structured Extraction**: Invokes Gemini (`google-genai`) with `response_schema=ExtractedInvoice` (Pydantic v2) to produce validated line items, totals, dates, GSTIN, vendor, and payment terms.
4. **Deterministic Rule Engine** (Zero Hallucination):
   - `MATH_ERROR` (`CRITICAL`): Validates `qty * unit_price` per line item and `|(sum(line_items) + gst_amount) - grand_total| <= 1.0`.
   - `DUPLICATE` (`CRITICAL`): Queries Supabase `invoices` for matching `invoice_number` + `vendor_name`. Short-circuits the semantic clause LLM call when flagged to save quota and latency.
   - `GST_INVALID` (`HIGH`): Validates the 15-character Indian GSTIN format via `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$`.
   - `PO_EXCEEDED` (`HIGH` / `CRITICAL`): Compares `grand_total` against the linked PO's `max_amount` with a strict `2%` tolerance ceiling and reports the exact INR overbilling amount.
5. **Semantic Contract Clause Audit**: Unless skipped due to a duplicate invoice, sends the extracted invoice JSON and the PO's `contract_text` to Gemini to uncover non-math policy breaches (e.g., shortened payment terms, banned surcharges/express fees) with verbatim `evidence_quote` citations.
6. **Risk Scoring & Persistence**:
   - `0` flags -> `AUTO_APPROVED_READY` (`risk_score` 0–15).
   - `1+` flags -> `NEEDS_REVIEW` (`CRITICAL` +40, `HIGH` +25, `MEDIUM` +15, `LOW` +5, capped at 100).
   - Persists rows into `invoices` and `audit_flags` and returns the complete payload.

## Human-in-the-Loop (HITL) Governance

- Flagged invoices appear in the split-screen Review Queue with the original document rendered beside structured line items and severity-tagged findings.
- Finance Managers can record `APPROVED`, `REJECTED`, or `CLARIFICATION_REQUESTED` decisions with a mandatory reviewer comment.
- Every decision appends an immutable row to `audit_logs` and updates the invoice status accordingly.

## Data Model

| Table | Purpose |
| --- | --- |
| `contracts_pos` | Purchase Orders, approved budget caps, payment terms, and contract clauses. |
| `invoices` | Uploaded invoices, extracted JSONB payload, risk score, status, and audit timing. |
| `audit_flags` | Rule-engine and AI clause violations linked to each invoice (`ON DELETE CASCADE`). |
| `audit_logs` | Immutable HITL reviewer decisions with comments and timestamps. |

## Error Handling & Resilience

- Gemini HTTP `429` / rate-limit errors are caught explicitly and returned as clean HTTP `429` JSON responses with retry guidance instead of unhandled 500 crashes.
- Pydantic v2 schemas enforce strict request/response validation across every endpoint.
