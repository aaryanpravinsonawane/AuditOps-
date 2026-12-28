import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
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
import {
  EASE_PREMIUM,
  RiskGauge,
  SEVERITY_META,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  SeverityPill,
  SpotlightCard,
  StatusPill,
} from '../components/ui'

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

const DEMO_SCENARIOS = [
  { num: '01', name: '01_clean_invoice.pdf', tag: 'Pass · Risk 0', dot: 'bg-emerald-400' },
  { num: '02', name: '02_overbilled_clause_violation.pdf', tag: 'PO Cap + Clause', dot: 'bg-amber-400' },
  { num: '03', name: '03_duplicate_math_error.pdf', tag: 'Duplicate + Math', dot: 'bg-rose-400' },
]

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
    acceptFile(event.dataTransfer.files?.[0])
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
    }, 1100)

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
      if (err.response?.status === 429) {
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

  const progressPct = result ? 100 : auditing ? Math.min(92, activeStep * 15) : 0

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="show"
      className="space-y-5"
    >
      <motion.div
        variants={STAGGER_ITEM}
        className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between"
      >
        <div>
          <div className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#d4c29a]">
            6-Step Hybrid Audit Pipeline
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.035em] text-white sm:text-3xl">
            Upload &amp; Audit Vendor Invoice
          </h1>
          <p className="mt-1 text-[13.5px] text-zinc-400">
            Bind an invoice to its Purchase Order for deterministic math, GSTIN, duplicate, and AI clause audits.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {DEMO_SCENARIOS.map((s) => (
            <div
              key={s.num}
              title={s.name}
              className="inline-flex items-center gap-2 rounded-lg border border-white/[0.075] bg-white/[0.025] px-2.5 py-1 text-[10.5px] font-medium text-zinc-300"
            >
              <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
              <span className="font-mono text-zinc-500">#{s.num}</span> {s.tag}
            </div>
          ))}
        </div>
      </motion.div>

      <div className="grid gap-5 xl:grid-cols-5">
        <motion.div variants={STAGGER_ITEM} className="space-y-4 xl:col-span-3">
          {/* Step 1: PO */}
          <SpotlightCard className="p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-5.5 w-5.5 items-center justify-center rounded-md border border-white/15 bg-white/[0.05] font-mono text-[10.5px] font-semibold text-[#d4c29a]">
                1
              </span>
              <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-300">
                Select Purchase Order &amp; Contract
              </label>
            </div>

            <select
              value={selectedPoId}
              onChange={(e) => setSelectedPoId(e.target.value)}
              disabled={auditing || !pos.length}
              className="mt-3.5 w-full rounded-xl border border-white/[0.1] bg-[#070709] px-4 py-3 text-sm font-medium text-white outline-none transition focus:border-[#d4c29a]/60 focus:ring-2 focus:ring-[#d4c29a]/15 disabled:opacity-60"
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
                <div className="grid gap-4 text-xs sm:grid-cols-3">
                  <div>
                    <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-zinc-500">
                      Approved Budget
                    </span>
                    <div className="mt-1 font-mono text-sm font-semibold text-white tabular-nums">
                      {formatINR(selectedPo.max_amount)}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-500 tabular-nums">
                      +2% ceiling: {formatINR(Number(selectedPo.max_amount) * 1.02)}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-zinc-500">
                      Payment Terms
                    </span>
                    <div className="mt-1 text-sm font-semibold text-[#e4d5b2]">
                      {selectedPo.payment_terms}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-zinc-500">
                      Vendor GSTIN
                    </span>
                    <div className="mt-1 font-mono text-xs font-medium text-emerald-300">
                      {selectedPo.vendor_gstin}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowContract((v) => !v)}
                  className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white/20 hover:text-white"
                >
                  {showContract ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  {showContract ? 'Hide Contract Clauses' : 'Inspect Authoritative Contract Clauses'}
                </button>
                <AnimatePresence>
                  {showContract && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.24, ease: EASE_PREMIUM }}
                      className="overflow-hidden"
                    >
                      <p className="mt-3 rounded-lg border border-white/[0.06] bg-black/45 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
                        {selectedPo.contract_text}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </SpotlightCard>

          {/* Step 2: Dropzone */}
          <SpotlightCard className="p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-5.5 w-5.5 items-center justify-center rounded-md border border-white/15 bg-white/[0.05] font-mono text-[10.5px] font-semibold text-[#d4c29a]">
                2
              </span>
              <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-300">
                Upload Invoice Document (PDF, PNG, JPG, WEBP)
              </label>
            </div>

            <motion.div
              whileHover={!auditing ? { scale: 1.004 } : undefined}
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => !auditing && inputRef.current?.click()}
              className={`relative mt-3.5 flex min-h-[206px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed px-6 py-10 text-center transition-all duration-200 ${
                auditing
                  ? 'border-[#d4c29a]/55 bg-[#d4c29a]/[0.04] cursor-wait'
                  : isDragging
                    ? 'border-[#d4c29a] bg-[#d4c29a]/[0.08]'
                    : file
                      ? 'border-emerald-400/40 bg-emerald-400/[0.04]'
                      : 'border-white/[0.13] bg-black/35 hover:border-white/30 hover:bg-white/[0.02]'
              }`}
            >
              {auditing && <div className="scan-beam" />}

              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => acceptFile(e.target.files?.[0])}
              />

              {file ? (
                <motion.div
                  initial={{ scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="relative z-10 flex flex-col items-center"
                >
                  <div
                    className={`rounded-xl border p-3.5 ${
                      auditing
                        ? 'border-[#d4c29a]/35 bg-[#d4c29a]/10 text-[#e4d5b2]'
                        : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                    }`}
                  >
                    <FileText className="h-7 w-7" strokeWidth={1.6} />
                  </div>
                  <p className="mt-3.5 max-w-md truncate text-sm font-semibold text-white">
                    {file.name}
                  </p>
                  <p className="mt-1 text-xs text-zinc-400 tabular-nums">
                    {(file.size / 1024).toFixed(1)} KB ·{' '}
                    {auditing ? 'Compliance scan in progress...' : 'Ready for Hybrid Audit'}
                  </p>
                  {!auditing && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setFile(null)
                        setResult(null)
                      }}
                      className="mt-3.5 inline-flex items-center gap-1 rounded-full border border-white/12 bg-zinc-900/80 px-3 py-1 text-xs font-medium text-zinc-300 transition hover:border-rose-400/50 hover:text-rose-300"
                    >
                      <X className="h-3 w-3" /> Change file
                    </button>
                  )}
                </motion.div>
              ) : (
                <div className="relative z-10 flex flex-col items-center">
                  <motion.div
                    animate={{ y: [0, -3, 0] }}
                    transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="rounded-xl border border-white/12 bg-zinc-900/90 p-3.5 text-zinc-200 shadow-lg"
                  >
                    <UploadCloud className="h-7 w-7" strokeWidth={1.6} />
                  </motion.div>
                  <p className="mt-4 text-sm font-medium text-zinc-100">
                    Drag &amp; drop an invoice PDF, or{' '}
                    <span className="text-[#e4d5b2] underline decoration-[#d4c29a]/40 underline-offset-4">
                      browse files
                    </span>
                  </p>
                  <p className="mt-1.5 text-xs text-zinc-500">
                    Digital PDFs parsed via PyMuPDF · Scanned PDFs &amp; images via Gemini Vision · Max 15 MB
                  </p>
                </div>
              )}
            </motion.div>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className={`mt-4 flex items-start gap-3 rounded-xl border px-4 py-3 text-xs ${
                    isRateLimited
                      ? 'border-amber-400/35 bg-amber-400/10 text-amber-200'
                      : 'border-rose-400/35 bg-rose-400/10 text-rose-200'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      {isRateLimited ? 'Gemini Rate Limit Reached (HTTP 429)' : 'Audit Request Error'}
                    </p>
                    <p className="mt-0.5 opacity-90">{error}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              whileHover={!file || !selectedPoId || auditing ? undefined : { scale: 1.008 }}
              whileTap={!file || !selectedPoId || auditing ? undefined : { scale: 0.988 }}
              type="button"
              disabled={!file || !selectedPoId || auditing}
              onClick={runAudit}
              className="btn-premium mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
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
            </motion.button>
          </SpotlightCard>
        </motion.div>

        {/* Right Column: Telemetry */}
        <motion.div variants={STAGGER_ITEM} className="xl:col-span-2">
          <SpotlightCard className="h-full p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[13.5px] font-semibold tracking-tight text-white">
                  Pipeline Telemetry
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">Live execution stages</p>
              </div>
              {result && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-300 tabular-nums">
                  <Clock className="h-3 w-3" />
                  {formatDuration(result.audit_duration_ms)}
                </span>
              )}
            </div>

            <div className="mt-4 h-[2px] w-full overflow-hidden rounded-full bg-white/[0.08]">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[#d4c29a] via-zinc-100 to-emerald-400"
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.45, ease: EASE_PREMIUM }}
              />
            </div>

            <div className="mt-5 space-y-2.5">
              {SCAN_STEPS.map((step) => {
                const Icon = step.icon
                const isDone = result ? true : activeStep > step.id
                const isActive = auditing && activeStep === step.id
                const skipped = Boolean(result?.duplicate_short_circuited && step.id === 5)

                return (
                  <motion.div
                    key={step.id}
                    initial={false}
                    animate={{
                      x: isActive ? 3 : 0,
                      borderColor: skipped
                        ? 'rgba(251, 191, 36, 0.3)'
                        : isDone
                          ? 'rgba(52, 211, 153, 0.25)'
                          : isActive
                            ? 'rgba(212, 194, 154, 0.5)'
                            : 'rgba(255, 255, 255, 0.06)',
                      backgroundColor: isActive
                        ? 'rgba(212, 194, 154, 0.06)'
                        : isDone && !skipped
                          ? 'rgba(52, 211, 153, 0.04)'
                          : 'rgba(0, 0, 0, 0.28)',
                    }}
                    transition={{ duration: 0.25, ease: EASE_PREMIUM }}
                    className="flex items-start gap-3 rounded-xl border p-3.5"
                  >
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        skipped
                          ? 'bg-amber-400/12 text-amber-300'
                          : isDone
                            ? 'bg-emerald-400/12 text-emerald-300'
                            : isActive
                              ? 'bg-[#d4c29a]/15 text-[#e4d5b2]'
                              : 'bg-white/[0.04] text-zinc-500'
                      }`}
                    >
                      {isActive ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isDone && !skipped ? (
                        <motion.span
                          initial={{ scale: 0.5 }}
                          animate={{ scale: 1 }}
                          transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </motion.span>
                      ) : (
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.7} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-xs font-medium ${
                            isDone || isActive ? 'text-white' : 'text-zinc-400'
                          }`}
                        >
                          {step.id}. {step.title}
                        </p>
                        {skipped && (
                          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-amber-300">
                            Skipped
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
                        {skipped
                          ? 'Short-circuited after duplicate match to save Gemini quota.'
                          : step.desc}
                      </p>
                    </div>
                  </motion.div>
                )
              })}
            </div>
          </SpotlightCard>
        </motion.div>
      </div>

      {/* Audit Result Card */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: EASE_PREMIUM }}
            className="hero-surface overflow-hidden"
          >
            <div className="flex flex-col gap-5 border-b border-white/[0.065] p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-5">
                <RiskGauge score={result.invoice.risk_score} size={76} strokeWidth={6} showLabel />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={result.invoice.status} />
                    <span className="rounded-full border border-white/[0.1] bg-black/40 px-2.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      {result.extraction_mode}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-lg font-semibold tracking-tight text-white">
                    {result.invoice.invoice_number} — {result.invoice.vendor_name}
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-400 tabular-nums">
                    Grand Total:{' '}
                    <span className="font-mono font-medium text-zinc-100">
                      {formatINR(result.invoice.grand_total)}
                    </span>{' '}
                    · GSTIN:{' '}
                    <span className="font-mono text-zinc-300">
                      {result.invoice.gstin || 'MISSING'}
                    </span>{' '}
                    · {formatDuration(result.audit_duration_ms)}
                  </p>
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onOpenInvoice(result.invoice.id)}
                className="btn-premium inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
              >
                Open Review Queue
                <ArrowRight className="h-3.5 w-3.5" />
              </motion.button>
            </div>

            <div className="p-6">
              {result.flags.length === 0 ? (
                <div className="flex items-center gap-3.5 rounded-xl border border-emerald-400/25 bg-emerald-400/[0.07] p-4 text-sm text-emerald-100">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <p className="font-semibold">Zero compliance violations detected</p>
                    <p className="mt-0.5 text-xs text-emerald-200/75">
                      Deterministic math, Indian GSTIN regex, duplicate ledger, PO budget ceiling, and Gemini contract clauses all passed.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-zinc-500">
                    Detected Compliance Flags ({result.flags.length})
                  </p>
                  <div className="grid gap-3 md:grid-cols-2">
                    {result.flags.map((flag, idx) => {
                      const meta = SEVERITY_META[flag.severity] || SEVERITY_META.LOW
                      return (
                        <motion.div
                          key={flag.id || idx}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.05, duration: 0.3, ease: EASE_PREMIUM }}
                          className={`relative overflow-hidden rounded-xl border p-4 pl-5 ${meta.card}`}
                        >
                          <span className={`absolute inset-y-0 left-0 w-[2px] ${meta.rail}`} />
                          <div className="flex flex-wrap items-center gap-2">
                            <SeverityPill severity={flag.severity} />
                            <span className="font-mono text-xs font-semibold text-white">
                              {flag.flag_type}
                            </span>
                            <span className="rounded bg-black/40 px-2 py-0.5 font-mono text-[9.5px] text-zinc-400">
                              {flag.source}
                            </span>
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-zinc-200">
                            {flag.description}
                          </p>
                          {flag.evidence_quote && (
                            <blockquote className="mt-2.5 rounded-lg border border-white/[0.06] bg-black/40 px-3 py-2 font-mono text-[10.5px] text-zinc-400">
                              “{flag.evidence_quote}”
                            </blockquote>
                          )}
                        </motion.div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
