-- =====================================================================
-- AuditOps v2 — Multi-Industry Tenants & Monthly Audits Migration
-- Safe to run on an existing AuditOps Supabase database (non-destructive).
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Industry Organizations (Tenants)
CREATE TABLE IF NOT EXISTS public.organizations (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name              TEXT NOT NULL,
    industry          TEXT NOT NULL CHECK (
                          industry IN (
                              'IT & Cloud',
                              'Manufacturing',
                              'Healthcare',
                              'Logistics & Freight',
                              'Retail & E-Commerce'
                          )
                      ),
    email             TEXT UNIQUE NOT NULL,
    password_hash     TEXT NOT NULL,
    default_po_prefix TEXT NOT NULL DEFAULT 'PO',
    compliance_focus  TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Add tenant isolation (org_id) & monthly cycle (audit_month) columns
ALTER TABLE public.contracts_pos
    ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;

ALTER TABLE public.invoices
    ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS audit_month TEXT;

ALTER TABLE public.audit_logs
    ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_pos_org_id ON public.contracts_pos (org_id);
CREATE INDEX IF NOT EXISTS idx_invoices_org_month ON public.invoices (org_id, audit_month);
CREATE INDEX IF NOT EXISTS idx_audit_logs_org_id ON public.audit_logs (org_id);

-- 3. Seed 3 Industry Demo Workspaces (Password for all 3 demo accounts: Demo@2026)
INSERT INTO public.organizations (id, name, industry, email, password_hash, default_po_prefix, compliance_focus)
VALUES
    (
        '11111111-1111-4111-8111-111111111101',
        'Meridian Enterprise Systems',
        'IT & Cloud',
        'it@auditops.demo',
        'pbkdf2_sha256$7218302552478c7ed594145db07f7336$417b8f28dec8c59e3d51cb996d5818eaf9ea0c57277fc1b148f7e839d12179d2',
        'PO-IT',
        'SaaS usage caps, Net-30 terms, banned express/emergency surcharges, GSTIN verification.'
    ),
    (
        '22222222-2222-4222-8222-222222222202',
        'Bharat Steel & Precision Works',
        'Manufacturing',
        'mfg@auditops.demo',
        'pbkdf2_sha256$d0984e594365ca6ad4595e7ac227f9ed$cd76560c53f024bb637698491d105443384b5676557d536d61ad1f428972c6e7',
        'PO-MFG',
        'Raw material unit-price variance, demurrage/handling fee bans, HSN/GST accuracy, Net-45 terms.'
    ),
    (
        '33333333-3333-4333-8333-333333333303',
        'ApexCare Diagnostics India',
        'Healthcare',
        'health@auditops.demo',
        'pbkdf2_sha256$38c602bd57d99199ddbf3c491f14e91f$e70f6e2680ffc2a819c2ab6f19e84228b1eb1021056534f725d0b547306c70cd',
        'PO-HLT',
        'Cold-chain surcharge controls, medical batch GST compliance, Net-30 settlement rules.'
    )
ON CONFLICT (email) DO NOTHING;

-- 4. Attach any existing POs, invoices & audit_logs to the IT & Cloud demo workspace
UPDATE public.contracts_pos
SET org_id = '11111111-1111-4111-8111-111111111101'
WHERE org_id IS NULL;

UPDATE public.invoices
SET
    org_id = COALESCE(org_id, '11111111-1111-4111-8111-111111111101'),
    audit_month = COALESCE(audit_month, TO_CHAR(COALESCE(invoice_date::timestamptz, created_at), 'YYYY-MM'))
WHERE org_id IS NULL OR audit_month IS NULL;

UPDATE public.audit_logs
SET org_id = COALESCE(org_id, '11111111-1111-4111-8111-111111111101')
WHERE org_id IS NULL;

-- 5. Seed starter Purchase Orders for Manufacturing & Healthcare workspaces
INSERT INTO public.contracts_pos (
    org_id,
    po_number,
    vendor_name,
    vendor_gstin,
    max_amount,
    payment_terms,
    contract_text,
    file_url
)
VALUES
    (
        '22222222-2222-4222-8222-222222222202',
        'PO-MFG-2026-01',
        'Kalyani Industrial Alloys Pvt Ltd',
        '27AABCK5678M1Z9',
        350000.00,
        'Net-45 Days',
        '1. Payment terms are strictly Net-45 days from Goods Receipt Note (GRN). 2. Maximum approved PO budget is INR 3,50,000 including 18% GST (max 2% tolerance). 3. Demurrage charges, emergency air-freight, and unapproved handling surcharges are excluded under Clause 6.1. 4. Valid 15-character Indian GSTIN and matching HSN codes are mandatory.',
        NULL
    ),
    (
        '33333333-3333-4333-8333-333333333303',
        'PO-HLT-2026-01',
        'MedLine BioSupply India Pvt Ltd',
        '27AABCM9012H1Z3',
        220000.00,
        'Net-30 Days',
        '1. Payment terms are strictly Net-30 days from invoice verification. 2. Maximum approved PO budget is INR 2,20,000 including GST (max 2% tolerance). 3. Unapproved cold-chain rush fees, repackaging charges, and emergency courier surcharges are prohibited under Clause 3.4. 4. All invoices must carry a valid 15-character Indian GSTIN.',
        NULL
    )
ON CONFLICT (po_number) DO NOTHING;
