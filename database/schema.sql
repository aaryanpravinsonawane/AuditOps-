-- =====================================================================
-- AuditOps AI — PostgreSQL Schema for Supabase
-- Run this script in the Supabase SQL Editor before starting the app.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Purchase Orders & Master Vendor Contracts
CREATE TABLE IF NOT EXISTS public.contracts_pos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_number       TEXT UNIQUE NOT NULL,
    vendor_name     TEXT NOT NULL,
    vendor_gstin    TEXT NOT NULL,
    max_amount      NUMERIC(12, 2) NOT NULL,
    payment_terms   TEXT NOT NULL,
    contract_text   TEXT NOT NULL,
    file_url        TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Audited Invoices
CREATE TABLE IF NOT EXISTS public.invoices (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id             UUID REFERENCES public.contracts_pos(id) ON DELETE SET NULL,
    invoice_number    TEXT,
    vendor_name       TEXT,
    gstin             TEXT,
    invoice_date      DATE,
    due_date          DATE,
    grand_total       NUMERIC(12, 2),
    extracted_json    JSONB,
    risk_score        INT NOT NULL DEFAULT 0 CHECK (risk_score >= 0 AND risk_score <= 100),
    status            TEXT NOT NULL DEFAULT 'PENDING'
                      CHECK (status IN ('PENDING', 'AUTO_APPROVED_READY', 'NEEDS_REVIEW', 'APPROVED', 'REJECTED')),
    file_url          TEXT,
    audit_duration_ms INT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_lookup
    ON public.invoices (LOWER(invoice_number), LOWER(vendor_name));
CREATE INDEX IF NOT EXISTS idx_invoices_status
    ON public.invoices (status);
CREATE INDEX IF NOT EXISTS idx_invoices_created_at
    ON public.invoices (created_at DESC);

-- 3. Deterministic & AI-Detected Audit Flags
CREATE TABLE IF NOT EXISTS public.audit_flags (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id      UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    source          TEXT NOT NULL CHECK (source IN ('RULE_ENGINE', 'AI_CLAUSE_AUDIT')),
    flag_type       TEXT NOT NULL CHECK (flag_type IN ('MATH_ERROR', 'DUPLICATE', 'PO_EXCEEDED', 'GST_INVALID', 'CONTRACT_VIOLATION')),
    severity        TEXT NOT NULL CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
    description     TEXT NOT NULL,
    evidence_quote  TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_flags_invoice_id
    ON public.audit_flags (invoice_id);

-- 4. Immutable Human-in-the-Loop Audit Trail
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id      UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    reviewer_email  TEXT NOT NULL,
    action          TEXT NOT NULL CHECK (action IN ('APPROVED', 'REJECTED', 'CLARIFICATION_REQUESTED')),
    comment         TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_invoice_id
    ON public.audit_logs (invoice_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
    ON public.audit_logs (created_at DESC);

-- =====================================================================
-- Storage Bucket Reminder
-- =====================================================================
-- Create a PUBLIC storage bucket named `documents` in Supabase Dashboard:
--   Storage -> New bucket -> Name: documents -> Public bucket: ON
-- Or execute:
--   INSERT INTO storage.buckets (id, name, public)
--   VALUES ('documents', 'documents', true)
--   ON CONFLICT (id) DO NOTHING;

-- =====================================================================
-- Seed Data: Realistic Indian Purchase Order
-- =====================================================================
INSERT INTO public.contracts_pos (
    po_number,
    vendor_name,
    vendor_gstin,
    max_amount,
    payment_terms,
    contract_text,
    file_url
)
VALUES (
    'PO-2026-04',
    'Apex Cloud & Infra Solutions Pvt Ltd',
    '27AABCA1234F1Z5',
    150000.00,
    'Net-30 Days',
    '1. Payment terms are strictly Net-30 days from invoice date. 2. Maximum approved Purchase Order budget is INR 1,50,000 including 18% GST (max 2% tolerance). 3. Express shipping, convenience fees, and emergency surcharges are strictly excluded under Clause 4.2 unless pre-approved in writing. 4. All vendor invoices must include a valid 15-character Indian GSTIN.',
    NULL
)
ON CONFLICT (po_number) DO NOTHING;
