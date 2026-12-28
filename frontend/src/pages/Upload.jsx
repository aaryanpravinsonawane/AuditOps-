import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Database,
  FileSearch,
  FileText,
  Loader2,
  Scale,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react'
import api, { formatDuration, formatINR } from '../api/client'

const SCAN_STEPS = [
  {
    id: 1,
    title: 'Supabase Storage Ingestion',
    desc: 'Uploading raw invoice to public documents bucket',
    icon: Database,
  },
  {
    id: 2,
    title: 'PyMuPDF / Multimodal Parsing',
    desc: 'Extracting text layer or preparing vision fallback bytes',
    icon: FileSearch,
  },
  {
    id: 3,
    title: 'Gemini Structured Extraction',
    desc: 'Mapping line items, GSTIN, dates, and payment terms',
    icon: Sparkles,
  },
  {
    id: 4,
    title: 'Deterministic Rule Engine',
    desc: 'Running math checks, GSTIN regex, duplicate & PO cap rules',
    icon: ShieldCheck,
  },
  {
    id: 5,
    title: 'AI Contract Clause Audit',
    desc: 'Checking semantic policy terms & prohibited surcharges',
    icon: Scale,
  },
  {
    id: 6,
    title: 'Risk Scoring & Ledger Commit',
    desc: 'Computing 0–100 risk score and persisting audit flags',
    icon: Cpu,
  },
]

const SEVERITY_BADGE = {
  CRITICAL: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  HIGH: 'bg-orange-500/15 text-orange-300 border-orange-500/35',
  MEDIUM: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  LOW: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
}

export default function Upload({ onAuditComplete, onOpenInvoice }) {
  const [pos, setPos] = useState([])
  const [selectedPoId, setSelectedPoId] = useState('')
  const [showContract, setShowContract] = useState(false)
  const [file, setFile] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [auditing, setAuditing] = useState(false)
  const [activeStep, setActiveStep] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [isRateLimited, setIsRateLimited] = useState(false)
  const inputRef = useRef(null)
  const timerRef = useRef(null)

  useEffect(() => {
    const loadPos = async () => {
      try {
        const { data } = await api.get('/api/pos')
        setPos(data || [])
        if (data?.length) setSelectedPoId(data[0].id)
      } catch (err) {
        setError(
          err.response?.data?.detail ||
            'Could not load Purchase Orders from backend. Ensure schema.sql has been executed in Supabase.',
        )
      }
    }
    loadPos()
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  const selectedPo = pos.find((p) => p.id === selectedPoId) || null

  const acceptFile = (candidate) => {
    if (!candidate) return
    const ok = /\.(pdf|png|jpg|jpeg|webp)$/i.test(candidate.name)
    if (!ok) {
      setError('Unsupported file format. Please select a PDF, PNG, JPG, JPEG, or WEBP invoice.')
      return
    }
    setError('')
    setIsRateLimited(false)
    setResult(null)
    setFile(candidate)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setIsDragging(false)
    const dropped = event.dataTransfer.files?.[0]
    acceptFile(dropped)
  }

  const runAudit = async () => {
    if (!file || !selectedPoId) return
    setAuditing(true)
    setError('')
    setIsRateLimited(false)
    setResult(null)
    setActiveStep(1)

    let current = 1
    timerRef.current = setInterval(() => {
      current = Math.min(current + 1, 5)
      setActiveStep(current)
    }, 1150)

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('po_id', selectedPoId)

      const { data } = await api.post('/api/invoices/audit', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      if (timerRef.current) clearInterval(timerRef.current)
      setActiveStep(6)
      setResult(data)
      onAuditComplete?.()
    } catch (err) {
      if (timerRef.current) clearInterval(timerRef.current)
      const status = err.response?.status
      if (status === 429) {
        setIsRateLimited(true)
        setError(
          err.response?.data?.detail ||
            'Gemini API free-tier rate limit reached (HTTP 429). Please wait 15 seconds and retry.',
        )
      } else {
        setError(
          err.response?.data?.detail ||
            'Audit pipeline failed. Verify backend logs, API keys, and Supabase Storage permissions.',
        )
      }
      setActiveStep(0)
    } finally {
      setAuditing(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
          <Sparkles className="h-3.5 w-3.5" />
          6-Step Hybrid Audit Pipeline
        </div>
        <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Upload &amp; Audit Vendor Invoice
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Bind an invoice to its authoritative Purchase Order for 3-way math, GSTIN, duplicate, and clause checks.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Left column: Form + Dropzone */}
        <div className="space-y-5 xl:col-span-3">
          {/* PO Selector */}
          <div className="panel p-5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
              1. Select Purchase Order &amp; Master Contract
            </label>
            <select
              value={selectedPoId}
              onChange={(e) => setSelectedPoId(e.target.value)}
              disabled={auditing || !pos.length}
              className="mt-2.5 w-full rounded-xl border border-slate-700/80 bg-[#0b111e] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-sky-500"
            >
              {pos.length === 0 ? (
                <option value="">No Purchase Orders loaded</option>
              ) : (
                pos.map((po) => (
                  <option key={po.id} value={po.id}>
                    {po.po_number} — {po.vendor_name} (Cap: {formatINR(po.max_amount)})
                  </option>
                ))
              )}
            </select>

            {selectedPo && (
              <div className="panel-subtle mt-4 p-4">
                <div className="grid gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <span className="text-slate-400">Approved Budget</span>
                    <div className="mt-0.5 font-semibold text-white tabular-nums">
                      {formatINR(selectedPo.max_amount)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      +2% ceiling: {formatINR(Number(selectedPo.max_amount) * 1.02)}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Payment Terms</span>
                    <div className="mt-0.5 font-semibold text-sky-300">
                      {selectedPo.payment_terms}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Vendor GSTIN</span>
                    <div className="mt-0.5 font-mono text-[11px] font-medium text-emerald-300">
                      {selectedPo.vendor_gstin}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowContract((v) => !v)}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
                >
                  {showContract ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  {showContract ? 'Hide Contract Clauses' : 'Inspect Authoritative Contract Clauses'}
                </button>
                <AnimatePresence>
                  {showContract && (
                    <motion.p
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden pt-2 text-xs leading-relaxed text-slate-300"
                    >
                      {selectedPo.contract_text}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Drag-and-Drop Zone */}
          <div className="panel p-5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
              2. Upload Invoice Document (PDF, PNG, JPG, WEBP)
            </label>

            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
                isDragging
                  ? 'border-sky-400 bg-sky-500/10'
                  : file
                    ? 'border-emerald-500/40 bg-emerald-500/5'
                    : 'border-slate-700/80 bg-[#0b111e]/70 hover:border-slate-500'
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => acceptFile(e.target.files?.[0])}
              />

              {file ? (
                <div className="flex flex-col items-center">
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-300">
                    <FileText className="h-7 w-7" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-white">{file.name}</p>
                  <p className="mt-1 text-xs text-slate-400 tabular-nums">
                    {(file.size / 1024).toFixed(1)} KB · Ready for Hybrid AI Audit
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setFile(null)
                      setResult(null)
                    }}
                    className="mt-3 inline-flex items-center gap-1 rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:border-rose-500/50 hover:text-rose-300"
                  >
                    <X className="h-3 w-3" /> Remove file
                  </button>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-3 text-sky-400">
                    <UploadCloud className="h-7 w-7" />
                  </div>
                  <p className="mt-3 text-sm font-medium text-slate-200">
                    Drag &amp; drop an invoice here, or <span className="text-sky-400">browse files</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Supports digital PDFs (PyMuPDF) and scanned PDFs/images (Gemini multimodal) · Max 15 MB
                  </p>
                </>
              )}
            </div>

            {error && (
              <div
                className={`mt-4 flex items-start gap-3 rounded-xl border px-4 py-3 text-xs ${
                  isRateLimited
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                }`}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">
                    {isRateLimited ? 'Gemini Rate Limit Reached (HTTP 429)' : 'Audit Request Error'}
                  </p>
                  <p className="mt-0.5 opacity-90">{error}</p>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={!file || !selectedPoId || auditing}
              onClick={runAudit}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-900/30 transition hover:from-sky-400 hover:to-indigo-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {auditing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Executing Hybrid AI Audit...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Run Hybrid Audit
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right column: Animated 6-step pipeline tracker */}
        <div className="panel p-5 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Live Pipeline Telemetry</h2>
              <p className="text-xs text-slate-400">Real-time execution stages</p>
            </div>
            {result && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 tabular-nums">
                <Clock className="h-3 w-3" />
                {formatDuration(result.audit_duration_ms)}
              </span>
            )}
          </div>

          <div className="mt-5 space-y-3">
            {SCAN_STEPS.map((step) => {
              const Icon = step.icon
              const isDone = result ? true : activeStep > step.id
              const isActive = auditing && activeStep === step.id
              const skipped =
                result?.duplicate_short_circuited && step.id === 5

              return (
                <motion.div
                  key={step.id}
                  initial={false}
                  animate={{
                    borderColor: skipped
                      ? 'rgba(245, 158, 11, 0.35)'
                      : isDone
                        ? 'rgba(16, 185, 129, 0.35)'
                        : isActive
                          ? 'rgba(56, 189, 248, 0.55)'
                          : 'rgba(148, 163, 184, 0.12)',
                    backgroundColor: isActive
                      ? 'rgba(56, 189, 248, 0.08)'
                      : isDone && !skipped
                        ? 'rgba(16, 185, 129, 0.05)'
                        : 'rgba(15, 23, 42, 0.45)',
                  }}
                  className="flex items-start gap-3 rounded-xl border p-3"
                >
                  <div
                    className={`mt-0.5 rounded-lg p-1.5 ${
                      skipped
                        ? 'bg-amber-500/15 text-amber-300'
                        : isDone
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : isActive
                            ? 'bg-sky-500/15 text-sky-300'
                            : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {isActive ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : isDone && !skipped ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-xs font-semibold ${
                          isDone || isActive ? 'text-white' : 'text-slate-400'
                        }`}
                      >
                        {step.id}. {step.title}
                      </p>
                      {skipped && (
                        <span className="text-[10px] font-medium text-amber-300">
                          Skipped (Duplicate)
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {skipped
                        ? 'Short-circuited to save Gemini quota after duplicate match.'
                        : step.desc}
                    </p>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Audit Result Card */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="panel overflow-hidden border-sky-500/30"
          >
            <div className="flex flex-col gap-4 border-b border-slate-800/80 bg-slate-900/50 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      result.invoice.status === 'AUTO_APPROVED_READY'
                        ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                        : 'border-amber-500/35 bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {result.invoice.status}
                  </span>
                  <span className="rounded-full border border-slate-700 bg-slate-800/70 px-2.5 py-0.5 text-[11px] font-mono text-slate-300">
                    {result.extraction_mode}
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-bold text-white">
                  {result.invoice.invoice_number} — {result.invoice.vendor_name}
                </h3>
                <p className="text-xs text-slate-400 tabular-nums">
                  Grand Total: {formatINR(result.invoice.grand_total)} · GSTIN:{' '}
                  <span className="font-mono text-slate-300">{result.invoice.gstin || 'MISSING'}</span> · Completed in{' '}
                  {formatDuration(result.audit_duration_ms)}
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    Risk Score
                  </div>
                  <div
                    className={`text-3xl font-extrabold tabular-nums ${
                      result.invoice.risk_score >= 60
                        ? 'text-rose-400'
                        : result.invoice.risk_score >= 25
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                    }`}
                  >
                    {result.invoice.risk_score}
                    <span className="text-sm font-medium text-slate-500">/100</span>
                  </div>
                </div>
                <button
                  onClick={() => onOpenInvoice(result.invoice.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
                >
                  Open Review Queue
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="p-5">
              {result.flags.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <p className="font-semibold">Zero compliance issues detected</p>
                    <p className="text-xs text-emerald-200/80">
                      Math, Indian GSTIN, duplicate check, PO budget ceiling, and contract clauses all passed.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Detected Compliance Flags ({result.flags.length})
                  </p>
                  {result.flags.map((flag, idx) => (
                    <div
                      key={flag.id || idx}
                      className="rounded-xl border border-slate-800 bg-[#0b111e]/80 p-3.5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide ${
                            SEVERITY_BADGE[flag.severity] || SEVERITY_BADGE.LOW
                          }`}
                        >
                          {flag.severity}
                        </span>
                        <span className="font-mono text-xs font-semibold text-white">
                          {flag.flag_type}
                        </span>
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                          {flag.source}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-200">
                        {flag.description}
                      </p>
                      {flag.evidence_quote && (
                        <blockquote className="mt-2 border-l-2 border-slate-600 pl-3 font-mono text-[11px] text-slate-400">
                          “{flag.evidence_quote}”
                        </blockquote>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
