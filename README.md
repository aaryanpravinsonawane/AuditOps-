# AuditOps — AI Invoice & Contract Compliance Auditor

AuditOps is an enterprise-grade Accounts Payable & Procurement Compliance platform built with **Hybrid Intelligence**: Google Gemini extracts structured data and audits contract clauses, while a deterministic Python rule engine verifies math, Indian GSTIN syntax, duplicate submissions, and 3-way PO budget limits before routing exceptions to a Human-in-the-Loop (HITL) review queue.

## Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Recharts, Motion (`motion/react`), Lucide React, Axios
- **Backend**: Python 3.12, FastAPI, Uvicorn, Pydantic v2, PyMuPDF (`fitz`), `google-genai`, `supabase`, `fpdf2`
- **Database & Storage**: Supabase (PostgreSQL + public Storage bucket `documents`)
- **AI**: Google Gemini API via `google-genai` SDK with Structured Outputs

## Folder Structure

```text
auditops-ai/
├── database/schema.sql          # PostgreSQL DDL + PO-2026-04 seed
├── sample_docs/
│   └── generate_samples.py      # Generates 3 demo Indian tax invoice PDFs
├── backend/                     # FastAPI server (port 8000)
│   ├── requirements.txt
│   ├── .env.example
│   └── app/
│       ├── main.py
│       ├── config.py
│       ├── schemas.py
│       ├── services/
│       └── routers/
└── frontend/                    # React 19 dark-mode command center (port 5173)
    └── src/
        ├── api/client.js
        └── pages/
```

## Quick Start (Windows 11)

### 1. Supabase Setup
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run [`database/schema.sql`](database/schema.sql).
3. Open **Storage** and create a **Public** bucket named `documents`.
4. Copy your **Project URL** and **API Key** (Service Role key recommended for backend server writes, or Anon key with matching policies).

### 2. Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env with GEMINI_API_KEY, GEMINI_MODEL, SUPABASE_URL, SUPABASE_KEY
uvicorn app.main:app --reload --port 8000
```

### 3. Generate Sample Demo PDFs
```powershell
.\backend\.venv\Scripts\python.exe sample_docs\generate_samples.py
```
This creates:
- `sample_docs/01_clean_invoice.pdf` — Clean invoice (`#INV-2026-101`, INR 1,18,000, Net-30) -> expected `AUTO_APPROVED_READY`
- `sample_docs/02_overbilled_clause_violation.pdf` — Overbilled + prohibited surcharge + Net-7 (`#INV-2026-102`, INR 1,68,000) -> expected `PO_EXCEEDED` + `CONTRACT_VIOLATION`
- `sample_docs/03_duplicate_math_error.pdf` — Reused `#INV-2026-101` with intentional math error -> expected `DUPLICATE` + `MATH_ERROR`

### 4. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Set `VITE_API_URL` if your backend runs on a non-default URL.

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health & configuration check |
| `GET` | `/api/pos` | List Purchase Orders & contracts |
| `POST` | `/api/invoices/audit` | Run the 6-step Hybrid Audit pipeline on an uploaded invoice |
| `GET` | `/api/invoices` | List audited invoices with flags |
| `GET` | `/api/invoices/{id}` | Retrieve full invoice audit report & logs |
| `POST` | `/api/invoices/{id}/review` | Submit HITL decision (`APPROVED` / `REJECTED` / `CLARIFICATION_REQUESTED`) |
| `GET` | `/api/analytics/summary` | Dashboard KPIs & Recharts datasets |
| `GET` | `/api/audit-logs` | Searchable immutable compliance log entries |
