import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  HelpCircle,
  Loader2,
  Scale,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import api, { formatDateTime, formatINR } from '../api/client'
import {
  EASE_PREMIUM,
  RiskGauge,
  SEVERITY_META,
  SeverityPill,
  SpotlightCard,
  StatusPill,
} from '../components/ui'

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'NEEDS_REVIEW', label: 'Needs Review' },
  { key: 'AUTO_APPROVED_READY', label: 'Auto-Ready' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
]

function isImageUrl(url = '') {
  return /\.(png|jpe?g|webp)(\?|$)/i.test(url)
}

export default function ReviewQueue({ initialInvoiceId, onQueueUpdated }) {
  const [invoices, setInvoices] = useState([])
  const [filter, setFilter] = useState('ALL')
  const [selectedId, setSelectedId] = useState(initialInvoiceId || '')
  const [detail, setDetail] = useState(null)
  const [loadingList, setLoadingList] = useState(true)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [reviewerEmail, setReviewerEmail] = useState('finance.manager@meridian.in')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })

  const loadList = async (statusKey = filter) => {
    setLoadingList(true)
    try {
      const params = statusKey !== 'ALL' ? { status: statusKey } : {}
      const { data } = await api.get('/api/invoices', { params })
      const rows = data || []
      setInvoices(rows)

      if (initialInvoiceId && rows.some((r) => r.id === initialInvoiceId)) {
        setSelectedId(initialInvoiceId)
      } else if (!selectedId || !rows.some((r) => r.id === selectedId)) {
        setSelectedId(rows[0]?.id || '')
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.detail || 'Failed to load invoices queue.',
      })
    } finally {
      setLoadingList(false)
    }
  }

  const loadDetail = async (invoiceId) => {
    if (!invoiceId) {
      setDetail(null)
      return
    }
    setLoadingDetail(true)
    setFeedback({ type: '', text: '' })
    try {
      const { data } = await api.get(`/api/invoices/${invoiceId}`)
      setDetail(data)
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.detail || 'Failed to load invoice details.',
      })
    } finally {
      setLoadingDetail(false)
    }
  }

  useEffect(() => {
    loadList(filter)
  }, [filter])

  useEffect(() => {
    if (initialInvoiceId) setSelectedId(initialInvoiceId)
  }, [initialInvoiceId])

  useEffect(() => {
    loadDetail(selectedId)
  }, [selectedId])

  const submitDecision = async (action) => {
    if (!selectedId) return
    if (!comment.trim() || comment.trim().length < 3) {
      setFeedback({
        type: 'error',
        text: 'A mandatory reviewer comment (at least 3 characters) is required for the immutable audit trail.',
      })
      return
    }
    if (!reviewerEmail.trim()) {
      setFeedback({ type: 'error', text: 'Reviewer email is required.' })
      return
    }

    setSubmitting(true)
    setFeedback({ type: '', text: '' })
    try {
      await api.post(`/api/invoices/${selectedId}/review`, {
        reviewer_email: reviewerEmail.trim(),
        action,
        comment: comment.trim(),
      })
      setComment('')
      setFeedback({
        type: 'success',
        text: `Decision '${action}' committed immutably to audit_logs.`,
      })
      await Promise.all([loadDetail(selectedId), loadList(filter)])
      onQueueUpdated?.()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.detail || 'Failed to record HITL decision.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const extracted = detail?.extracted_json || {}
  const lineItems = extracted.line_items || []
  const flags = detail?.audit_flags || []
  const logs = detail?.audit_logs || []

  return (
    <div className="space-y-5">
      {/* Header + Animated Segmented Filter */}
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold text-amber-300">
            <Scale className="h-3.5 w-3.5" />
            Human-in-the-Loop (HITL) Desk
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-white sm:text-3xl">
            Invoice Review Queue
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Split-screen verification pairing original documents with extracted data and severity-ranked findings.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-800/90 bg-[#070b14]/90 p-1">
          {STATUS_FILTERS.map((f) => {
            const active = filter === f.key
            return (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="review-filter-pill"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 rounded-lg border border-sky-400/30 bg-sky-500/20"
                  />
                )}
                <span className="relative z-10">{f.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Horizontal Invoice Selector Cards */}
      <div className="flex gap-3 overflow-x-auto pb-1.5">
        {loadingList ? (
          <div className="flex items-center gap-2 py-3 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-sky-400" /> Loading review queue...
          </div>
        ) : invoices.length === 0 ? (
          <div className="panel w-full p-8 text-center text-sm text-slate-400">
            No invoices match the <span className="font-semibold text-white">{filter}</span> filter.
          </div>
        ) : (
          invoices.map((inv) => {
            const active = inv.id === selectedId
            const score = Number(inv.risk_score || 0)
            const tone =
              score >= 60
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                : score >= 25
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'

            return (
              <motion.button
                key={inv.id}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedId(inv.id)}
                className={`relative min-w-[230px] shrink-0 overflow-hidden rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-sky-400/55 bg-gradient-to-br from-sky-500/14 to-indigo-500/8 shadow-[0_12px_30px_-14px_rgba(56,189,248,0.45)]'
                    : 'border-slate-800/85 bg-[#0b111d]/85 hover:border-slate-600/80'
                }`}
              >
                {active && (
                  <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-sky-400 to-indigo-400" />
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-white">
                    {inv.invoice_number || 'UNTITLED'}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${tone}`}
                  >
                    {score}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-slate-300">
                  {inv.vendor_name || 'Unknown vendor'}
                </p>
                <div className="mt-2.5 flex items-center justify-between text-[11px] tabular-nums">
                  <span className="font-mono font-bold text-slate-100">
                    {formatINR(inv.grand_total)}
                  </span>
                  <span className="text-slate-400">{(inv.audit_flags || []).length} flag(s)</span>
                </div>
              </motion.button>
            )
          })
        )}
      </div>

      {/* Split-Screen HITL Workspace */}
      <AnimatePresence mode="wait">
        {detail && (
          <motion.div
            key={detail.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.26, ease: EASE_PREMIUM }}
            className="grid gap-5 xl:grid-cols-12"
          >
            {/* Left Pane: Document Viewer */}
            <div className="panel flex h-[780px] flex-col overflow-hidden xl:col-span-6">
              <div className="flex items-center justify-between border-b border-slate-800/70 bg-slate-950/50 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                  </div>
                  <span className="ml-1 flex items-center gap-1.5 font-mono text-[11px] font-medium text-slate-300">
                    <FileText className="h-3.5 w-3.5 text-sky-400" />
                    {detail.invoice_number}.pdf
                  </span>
                </div>
                {detail.file_url && (
                  <a
                    href={detail.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-sky-400/50 hover:text-white"
                  >
                    Open full screen
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              <div className="flex-1 bg-[#05080f]">
                {!detail.file_url ? (
                  <div className="flex h-full items-center justify-center text-sm text-slate-500">
                    No document preview URL attached.
                  </div>
                ) : isImageUrl(detail.file_url) ? (
                  <div className="flex h-full items-center justify-center overflow-auto p-4">
                    <img
                      src={detail.file_url}
                      alt={detail.invoice_number}
                      className="max-h-full rounded-xl border border-slate-800 object-contain shadow-2xl"
                    />
                  </div>
                ) : (
                  <iframe
                    title={`Invoice ${detail.invoice_number}`}
                    src={detail.file_url}
                    className="h-full w-full border-0"
                  />
                )}
              </div>
            </div>

            {/* Right Pane: Structured Data + Flags + Decision Console */}
            <div className="flex h-[780px] flex-col gap-4 overflow-y-auto pr-1 xl:col-span-6">
              {loadingDetail && (
                <div className="panel flex items-center gap-2 p-3.5 text-xs text-sky-300">
                  <Loader2 className="h-4 w-4 animate-spin" /> Syncing invoice record...
                </div>
              )}

              {/* Header Summary Card with Animated Risk Gauge */}
              <SpotlightCard className="p-5" spotColor="rgba(56,189,248,0.1)">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-extrabold text-white">
                        {detail.invoice_number}
                      </span>
                      <StatusPill status={detail.status} />
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-slate-300">
                      {detail.vendor_name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      PO Reference:{' '}
                      <span className="font-mono text-slate-300">
                        {detail.contracts_pos?.po_number || '—'}
                      </span>
                    </p>
                  </div>
                  <RiskGauge score={detail.risk_score} size={70} strokeWidth={6} showLabel />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                  <div className="panel-subtle p-2.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      GSTIN
                    </span>
                    <div className="mt-1 truncate font-mono text-[11px] font-semibold text-slate-100">
                      {detail.gstin || 'MISSING'}
                    </div>
                  </div>
                  <div className="panel-subtle p-2.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Terms
                    </span>
                    <div className="mt-1 font-semibold text-slate-100">
                      {extracted.payment_terms || '—'}
                    </div>
                  </div>
                  <div className="panel-subtle p-2.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      PO Cap
                    </span>
                    <div className="mt-1 font-mono font-semibold text-slate-200 tabular-nums">
                      {detail.contracts_pos ? formatINR(detail.contracts_pos.max_amount) : '—'}
                    </div>
                  </div>
                  <div className="panel-subtle p-2.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Grand Total
                    </span>
                    <div className="mt-1 font-mono font-bold text-sky-300 tabular-nums">
                      {formatINR(detail.grand_total)}
                    </div>
                  </div>
                </div>
              </SpotlightCard>

              {/* Compliance Flags */}
              <div className="panel p-5">
                <h2 className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-300">
                  <AlertOctagon className="h-4 w-4 text-amber-400" />
                  Compliance Findings ({flags.length})
                </h2>

                {flags.length === 0 ? (
                  <div className="flex items-center gap-3 rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3.5 text-xs text-emerald-100">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-300" />
                    All deterministic rule checks and AI contract clause audits passed with zero violations.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {flags.map((flag, idx) => {
                      const meta = SEVERITY_META[flag.severity] || SEVERITY_META.LOW
                      return (
                        <motion.div
                          key={flag.id || idx}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.05, ease: EASE_PREMIUM }}
                          className={`relative overflow-hidden rounded-xl border p-3.5 pl-4 ${meta.card}`}
                        >
                          <span className={`absolute inset-y-0 left-0 w-1 ${meta.rail}`} />
                          <div className="flex flex-wrap items-center gap-2">
                            <SeverityPill severity={flag.severity} />
                            <span className="font-mono text-xs font-bold text-white">
                              {flag.flag_type}
                            </span>
                            <span className="rounded bg-black/35 px-1.5 py-0.5 font-mono text-[9.5px] text-slate-300">
                              {flag.source}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-100">
                            {flag.description}
                          </p>
                          {flag.evidence_quote && (
                            <div className="mt-2 rounded-lg border border-white/5 bg-black/30 px-2.5 py-1.5 font-mono text-[10.5px] text-slate-300">
                              Evidence: “{flag.evidence_quote}”
                            </div>
                          )}
                        </motion.div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Line Items Table */}
              <div className="panel overflow-hidden">
                <div className="border-b border-slate-800/70 px-5 py-3 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-300">
                  Extracted Line Items
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800/60 bg-slate-950/35 text-[10px] uppercase tracking-wider text-slate-400">
                        <th className="px-5 py-2.5">Description</th>
                        <th className="px-3 py-2.5 text-right">Qty</th>
                        <th className="px-3 py-2.5 text-right">Unit</th>
                        <th className="px-3 py-2.5 text-right">GST</th>
                        <th className="px-5 py-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50">
                      {lineItems.length ? (
                        lineItems.map((item, idx) => (
                          <tr key={idx} className="transition hover:bg-slate-800/25">
                            <td className="px-5 py-2.5 font-medium text-slate-200">
                              {item.description}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                              {item.quantity}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                              {formatINR(item.unit_price)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-slate-400 tabular-nums">
                              {item.tax_rate}%
                            </td>
                            <td className="px-5 py-2.5 text-right font-mono font-bold text-white tabular-nums">
                              {formatINR(item.line_total)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="px-5 py-5 text-center text-slate-500">
                            No line items extracted.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot className="border-t border-slate-800/80 bg-slate-950/45 text-xs">
                      <tr>
                        <td colSpan={4} className="px-5 py-1.5 text-right text-slate-400">
                          Subtotal
                        </td>
                        <td className="px-5 py-1.5 text-right font-mono text-slate-200 tabular-nums">
                          {formatINR(extracted.subtotal)}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="px-5 py-1.5 text-right text-slate-400">
                          GST Amount
                        </td>
                        <td className="px-5 py-1.5 text-right font-mono text-slate-200 tabular-nums">
                          {formatINR(extracted.gst_amount)}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="px-5 py-2.5 text-right font-bold text-white">
                          Printed Grand Total
                        </td>
                        <td className="px-5 py-2.5 text-right font-mono font-extrabold text-sky-300 tabular-nums">
                          {formatINR(detail.grand_total)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Finance Manager Decision Console */}
              <div className="panel p-5">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-slate-300">
                  Finance Manager Decision (Immutable Log)
                </h2>

                <div className="mt-3.5 space-y-3">
                  <div>
                    <label className="text-[11px] font-medium text-slate-400">
                      Reviewer Email
                    </label>
                    <input
                      type="email"
                      value={reviewerEmail}
                      onChange={(e) => setReviewerEmail(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-xs text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
                      placeholder="finance.manager@company.in"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-400">
                      Mandatory Audit Comment *
                    </label>
                    <textarea
                      rows={3}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      className="mt-1 w-full resize-none rounded-xl border border-slate-700/80 bg-[#070b14] px-3.5 py-2.5 text-xs text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
                      placeholder="Document justification for approving, rejecting, or requesting clarification..."
                    />
                  </div>

                  <AnimatePresence>
                    {feedback.text && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                          feedback.type === 'success'
                            ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200'
                            : 'border-rose-400/30 bg-rose-500/12 text-rose-200'
                        }`}
                      >
                        {feedback.type === 'success' ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                        )}
                        {feedback.text}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      disabled={submitting}
                      onClick={() => submitDecision('APPROVED')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      disabled={submitting}
                      onClick={() => submitDecision('CLARIFICATION_REQUESTED')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      Clarify
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      disabled={submitting}
                      onClick={() => submitDecision('REJECTED')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </motion.button>
                  </div>
                </div>

                {logs.length > 0 && (
                  <div className="mt-5 border-t border-slate-800/80 pt-4">
                    <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">
                      Decision Timeline ({logs.length})
                    </p>
                    <div className="relative space-y-3 pl-4 before:absolute before:inset-y-1 before:left-1.5 before:w-px before:bg-slate-800">
                      {logs.map((entry) => (
                        <div key={entry.id} className="relative panel-subtle p-3 text-[11px]">
                          <span className="absolute -left-[13px] top-4 h-2 w-2 rounded-full border border-sky-400 bg-[#060911]" />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-slate-200">
                              {entry.action} · <span className="font-medium text-sky-300">{entry.reviewer_email}</span>
                            </span>
                            <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                              {formatDateTime(entry.created_at)}
                            </span>
                          </div>
                          <p className="mt-1.5 leading-relaxed text-slate-300">{entry.comment}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
