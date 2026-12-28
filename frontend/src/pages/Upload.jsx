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
  { num: '01', name: '01_clean_invoice.pdf', tag: 'Pass · Risk 0', tone: 'text-emerald-300 border-emerald-500/25 bg-emerald-500/8' },
  { num: '02', name: '02_overbilled_clause_violation.pdf', tag: 'PO Cap + Clause', tone: 'text-amber-300 border-amber-500/25 bg-amber-500/8' },
  { num: '03', name: '03_duplicate_math_error.pdf', tag: 'Duplicate + Math', tone: 'text-rose-300 border-rose-500/25 bg-rose-500/8' },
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
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={STAGGER_ITEM} className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3 py-1 text-[11px] font-semibold text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            6-Step Hybrid Audit Pipeline
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-[-0.03em] text-white sm:text-3xl">
            Upload &amp; Audit Vendor Invoice
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Bind an invoice to its Purchase Order for deterministic math, GSTIN, duplicate, and AI clause audits.
          </p>
        </div>

        {/* Subtle Viva Demo Order Reference */}
        <div className="flex flex-wrap gap-2">
          {DEMO_SCENARIOS.map((s) => (
            <div
              key={s.num}
              title={s.name}
              className={`rounded-lg border px-2.5 py-1 text-[10.5px] font-semibold ${s.tone}`}
            >
              <span className="font-mono opacity-75">#{s.num}</span> {s.tag}
            </div>
          ))}
        </div>
      </motion.div>

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Left Column: PO + Dropzone */}
        <motion.div variants={STAGGER_ITEM} className="space-y-5 xl:col-span-3">
          {/* Step 1: PO Selector */}
          <SpotlightCard className="p-5 sm:p-6" spotColor="rgba(56,189,248,0.1)">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-sky-400/30 bg-sky-500/15 font-mono text-[11px] font-bold text-sky-300">
                1
              </span>
              <label className="text-xs font-bold uppercase tracking-[0.09em] text-slate-300">
                Select Purchase Order &amp; Master Contract
              </label>
            </div>

            <select
              value={selectedPoId}
              onChange={(e) => setSelectedPoId(e.target.value)}
              disabled={auditing || !pos.length}
              className="mt-3.5 w-full rounded-xl border border-slate-700/80 bg-[#070b14] px-4 py-3 text-sm font-medium text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60"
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
                    <span className="text-[10.5px] font-medium uppercase tracking-wider text-slate-500">
                      Approved Budget
                    </span>
                    <div className="mt-1 font-mono text-sm font-bold text-white tabular-nums">
                      {formatINR(selectedPo.max_amount)}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                      +2% ceiling: {formatINR(Number(selectedPo.max_amount) * 1.02)}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10.5px] font-medium uppercase tracking-wider text-slate-500">
                      Payment Terms
                    </span>
                    <div className="mt-1 text-sm font-bold text-sky-300">
                      {selectedPo.payment_terms}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10.5px] font-medium uppercase tracking-wider text-slate-500">
                      Vendor GSTIN
                    </span>
                    <div className="mt-1 font-mono text-xs font-semibold text-emerald-300">
                      {selectedPo.vendor_gstin}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowContract((v) => !v)}
                  className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-slate-600 hover:text-white"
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
                      <p className="mt-3 rounded-lg border border-slate-800/80 bg-[#070b14]/80 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                        {selectedPo.contract_text}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </SpotlightCard>

          {/* Step 2: Upload Dropzone with Laser Scanner */}
          <SpotlightCard className="p-5 sm:p-6" spotColor="rgba(99,102,241,0.1)">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-indigo-400/30 bg-indigo-500/15 font-mono text-[11px] font-bold text-indigo-300">
                2
              </span>
              <label className="text-xs font-bold uppercase tracking-[0.09em] text-slate-300">
                Upload Invoice Document (PDF, PNG, JPG, WEBP)
              </label>
            </div>

            <motion.div
              whileHover={!auditing ? { scale: 1.005 } : undefined}
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => !auditing && inputRef.current?.click()}
              className={`relative mt-3.5 flex min-h-[210px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all duration-200 ${
                auditing
                  ? 'border-sky-400/60 bg-sky-500/[0.06] cursor-wait'
                  : isDragging
                    ? 'border-sky-400 bg-sky-500/12 shadow-[0_0_40px_rgba(56,189,248,0.18)]'
                    : file
                      ? 'border-emerald-500/45 bg-emerald-500/[0.05]'
                      : 'border-slate-700/80 bg-[#070b14]/75 hover:border-sky-500/50 hover:bg-slate-900/50'
              }`}
            >
              {/* Active laser beam sweep when scanning */}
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
                  initial={{ scale: 0.92, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="relative z-10 flex flex-col items-center"
                >
                  <div
                    className={`rounded-2xl border p-3.5 shadow-lg ${
                      auditing
                        ? 'border-sky-400/40 bg-sky-500/15 text-sky-300 shadow-sky-500/20'
                        : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300 shadow-emerald-500/15'
                    }`}
                  >
                    <FileText className="h-8 w-8" />
                  </div>
                  <p className="mt-3.5 max-w-md truncate text-sm font-bold text-white">
                    {file.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-400 tabular-nums">
                    {(file.size / 1024).toFixed(1)} KB ·{' '}
                    {auditing ? 'AI Compliance Scan in progress...' : 'Ready for Hybrid AI Audit'}
                  </p>
                  {!auditing && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setFile(null)
                        setResult(null)
                      }}
                      className="mt-3.5 inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900/70 px-3 py-1 text-xs font-medium text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300"
                    >
                      <X className="h-3 w-3" /> Change file
                    </button>
                  )}
                </motion.div>
              ) : (
                <div className="relative z-10 flex flex-col items-center">
                  <motion.div
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                    className="rounded-2xl border border-slate-700/80 bg-gradient-to-b from-slate-800/80 to-slate-900/90 p-4 text-sky-400 shadow-lg"
                  >
                    <UploadCloud className="h-8 w-8" />
                  </motion.div>
                  <p className="mt-4 text-sm font-semibold text-slate-100">
                    Drag &amp; drop an invoice PDF here, or{' '}
                    <span className="text-sky-400 underline decoration-sky-400/40 underline-offset-4">
                      browse files
                    </span>
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Digital PDFs parsed via PyMuPDF · Scanned PDFs &amp; images routed to Gemini Vision · Max 15 MB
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
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-bold">
                      {isRateLimited ? 'Gemini Rate Limit Reached (HTTP 429)' : 'Audit Request Error'}
                    </p>
                    <p className="mt-0.5 opacity-90">{error}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              whileHover={!file || !selectedPoId || auditing ? undefined : { scale: 1.01 }}
              whileTap={!file || !selectedPoId || auditing ? undefined : { scale: 0.985 }}
              type="button"
              disabled={!file || !selectedPoId || auditing}
              onClick={runAudit}
              className="btn-premium mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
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

        {/* Right Column: Animated 6-Step Telemetry Rail */}
        <motion.div variants={STAGGER_ITEM} className="xl:col-span-2">
          <SpotlightCard className="h-full p-5 sm:p-6" spotColor="rgba(56,189,248,0.1)">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold tracking-tight text-white">
                  Live Pipeline Telemetry
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">Real-time execution stages</p>
              </div>
              {result && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-300 tabular-nums">
                  <Clock className="h-3 w-3" />
                  {formatDuration(result.audit_duration_ms)}
                </span>
              )}
            </div>

            {/* Progress bar */}
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/80">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-400 to-emerald-400"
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
                      x: isActive ? 4 : 0,
                      borderColor: skipped
                        ? 'rgba(245, 158, 11, 0.35)'
                        : isDone
                          ? 'rgba(16, 185, 129, 0.32)'
                          : isActive
                            ? 'rgba(56, 189, 248, 0.55)'
                            : 'rgba(148, 163, 184, 0.1)',
                      backgroundColor: isActive
                        ? 'rgba(56, 189, 248, 0.09)'
                        : isDone && !skipped
                          ? 'rgba(16, 185, 129, 0.055)'
                          : 'rgba(7, 11, 20, 0.55)',
                    }}
                    transition={{ duration: 0.25, ease: EASE_PREMIUM }}
                    className="flex items-start gap-3 rounded-xl border p-3.5"
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                        skipped
                          ? 'bg-amber-500/15 text-amber-300'
                          : isDone
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : isActive
                              ? 'bg-sky-500/20 text-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.3)]'
                              : 'bg-slate-800/80 text-slate-500'
                      }`}
                    >
                      {isActive ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : isDone && !skipped ? (
                        <motion.span
                          initial={{ scale: 0.5, rotate: -20 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </motion.span>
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
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-amber-300">
                            Skipped
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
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

      {/* Audit Result Reveal Card */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 22, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.36, ease: EASE_PREMIUM }}
            className="hero-surface overflow-hidden"
          >
            <div className="flex flex-col gap-5 border-b border-slate-800/70 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-5">
                <RiskGauge score={result.invoice.risk_score} size={78} strokeWidth={6.5} showLabel />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={result.invoice.status} />
                    <span className="rounded-full border border-slate-700/80 bg-slate-900/75 px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-slate-300">
                      {result.extraction_mode}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-lg font-extrabold tracking-tight text-white">
                    {result.invoice.invoice_number} — {result.invoice.vendor_name}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                    Grand Total:{' '}
                    <span className="font-mono font-bold text-slate-200">
                      {formatINR(result.invoice.grand_total)}
                    </span>{' '}
                    · GSTIN:{' '}
                    <span className="font-mono text-slate-300">
                      {result.invoice.gstin || 'MISSING'}
                    </span>{' '}
                    · Audited in {formatDuration(result.audit_duration_ms)}
                  </p>
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onOpenInvoice(result.invoice.id)}
                className="btn-premium inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-bold text-white"
              >
                Open Review Queue
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </div>

            <div className="p-6">
              {result.flags.length === 0 ? (
                <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-bold">Zero compliance violations detected</p>
                    <p className="mt-0.5 text-xs text-emerald-200/80">
                      Deterministic math, Indian GSTIN regex, duplicate ledger, PO budget ceiling, and Gemini contract clauses all passed.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-slate-400">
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
                          transition={{ delay: idx * 0.06, duration: 0.3, ease: EASE_PREMIUM }}
                          className={`relative overflow-hidden rounded-xl border p-4 pl-5 ${meta.card}`}
                        >
                          <span className={`absolute inset-y-0 left-0 w-1 ${meta.rail}`} />
                          <div className="flex flex-wrap items-center gap-2">
                            <SeverityPill severity={flag.severity} />
                            <span className="font-mono text-xs font-bold text-white">
                              {flag.flag_type}
                            </span>
                            <span className="rounded-md bg-black/35 px-2 py-0.5 font-mono text-[9.5px] font-medium text-slate-300">
                              {flag.source}
                            </span>
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-slate-200">
                            {flag.description}
                          </p>
                          {flag.evidence_quote && (
                            <blockquote className="mt-2.5 rounded-lg border border-white/5 bg-black/30 px-3 py-2 font-mono text-[10.5px] text-slate-300">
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
