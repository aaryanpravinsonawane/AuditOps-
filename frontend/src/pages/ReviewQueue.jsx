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

export default function ReviewQueue({ selectedMonth = 'ALL', initialInvoiceId, onQueueUpdated }) {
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
      const params = {}
      if (statusKey !== 'ALL') params.status = statusKey
      if (selectedMonth !== 'ALL') params.month = selectedMonth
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
  }, [filter, selectedMonth])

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
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#d4c29a]">
            Human-in-the-Loop Desk
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.035em] text-white sm:text-3xl">
            Invoice Review Queue
          </h1>
          <p className="mt-0.5 text-[13.5px] text-zinc-400">
            Inspect original documents beside extracted line items and severity-ranked findings.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-white/[0.075] bg-black/50 p-1">
          {STATUS_FILTERS.map((f) => {
            const active = filter === f.key
            return (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active ? 'text-zinc-950' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="review-filter-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-zinc-100"
                  />
                )}
                <span className="relative z-10">{f.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Horizontal Selector */}
      <div className="flex gap-2.5 overflow-x-auto pb-1.5">
        {loadingList ? (
          <div className="flex items-center gap-2 py-3 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-[#d4c29a]" /> Loading queue...
          </div>
        ) : invoices.length === 0 ? (
          <div className="panel w-full p-8 text-center text-sm text-zinc-500">
            No invoices match the <span className="font-medium text-zinc-200">{filter}</span> filter.
          </div>
        ) : (
          invoices.map((inv) => {
            const active = inv.id === selectedId
            const score = Number(inv.risk_score || 0)
            const tone =
              score >= 60
                ? 'bg-rose-500/15 text-rose-300 border-rose-400/25'
                : score >= 25
                  ? 'bg-amber-400/12 text-amber-300 border-amber-400/25'
                  : 'bg-emerald-400/12 text-emerald-300 border-emerald-400/25'

            return (
              <motion.button
                key={inv.id}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.985 }}
                onClick={() => setSelectedId(inv.id)}
                className={`relative min-w-[228px] shrink-0 overflow-hidden rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-[#d4c29a]/45 bg-white/[0.06] shadow-[0_14px_30px_-18px_rgba(0,0,0,0.95)]'
                    : 'border-white/[0.07] bg-[#0b0b0e]/90 hover:border-white/18'
                }`}
              >
                {active && (
                  <span className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#d4c29a] to-transparent" />
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-white">
                    {inv.invoice_number || 'UNTITLED'}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${tone}`}
                  >
                    {score}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-zinc-400">
                  {inv.vendor_name || 'Unknown vendor'}
                </p>
                <div className="mt-2.5 flex items-center justify-between text-[11px] tabular-nums">
                  <span className="font-mono font-medium text-zinc-100">
                    {formatINR(inv.grand_total)}
                  </span>
                  <span className="text-zinc-500">{(inv.audit_flags || []).length} flag(s)</span>
                </div>
              </motion.button>
            )
          })
        )}
      </div>

      {/* Split-Screen Workspace */}
      <AnimatePresence mode="wait">
        {detail && (
          <motion.div
            key={detail.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE_PREMIUM }}
            className="grid gap-4 xl:grid-cols-12"
          >
            {/* Left Document Preview */}
            <div className="panel flex h-[780px] flex-col overflow-hidden xl:col-span-6">
              <div className="flex items-center justify-between border-b border-white/[0.065] bg-black/40 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                  </div>
                  <span className="ml-1 flex items-center gap-1.5 font-mono text-[11px] text-zinc-300">
                    <FileText className="h-3.5 w-3.5 text-[#d4c29a]" />
                    {detail.invoice_number}.pdf
                  </span>
                </div>
                {detail.file_url && (
                  <a
                    href={detail.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 transition hover:border-white/25 hover:text-white"
                  >
                    Full screen
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              <div className="flex-1 bg-[#030304]">
                {!detail.file_url ? (
                  <div className="flex h-full items-center justify-center text-sm text-zinc-500">
                    No document preview URL attached.
                  </div>
                ) : isImageUrl(detail.file_url) ? (
                  <div className="flex h-full items-center justify-center overflow-auto p-4">
                    <img
                      src={detail.file_url}
                      alt={detail.invoice_number}
                      className="max-h-full rounded-lg border border-white/10 object-contain"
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

            {/* Right Inspector */}
            <div className="flex h-[780px] flex-col gap-4 overflow-y-auto pr-1 xl:col-span-6">
              {loadingDetail && (
                <div className="panel flex items-center gap-2 p-3 text-xs text-[#e4d5b2]">
                  <Loader2 className="h-4 w-4 animate-spin" /> Syncing invoice record...
                </div>
              )}

              <SpotlightCard className="shrink-0 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-semibold text-white">
                        {detail.invoice_number}
                      </span>
                      <StatusPill status={detail.status} />
                    </div>
                    <p className="mt-1 truncate text-sm text-zinc-300">{detail.vendor_name}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      PO Reference:{' '}
                      <span className="font-mono text-zinc-300">
                        {detail.contracts_pos?.po_number || '—'}
                      </span>
                    </p>
                  </div>
                  <RiskGauge score={detail.risk_score} size={68} strokeWidth={5.5} showLabel />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                  <div className="panel-subtle p-2.5">
                    <span className="text-[9.5px] font-medium uppercase tracking-[0.1em] text-zinc-500">
                      GSTIN
                    </span>
                    <div className="mt-1 truncate font-mono text-[11px] text-zinc-100">
                      {detail.gstin || 'MISSING'}
                    </div>
                  </div>
                  <div className="panel-subtle p-2.5">
                    <span className="text-[9.5px] font-medium uppercase tracking-[0.1em] text-zinc-500">
                      Terms
                    </span>
                    <div className="mt-1 font-medium text-zinc-100">
                      {extracted.payment_terms || '—'}
                    </div>
                  </div>
                  <div className="panel-subtle p-2.5">
                    <span className="text-[9.5px] font-medium uppercase tracking-[0.1em] text-zinc-500">
                      PO Cap
                    </span>
                    <div className="mt-1 font-mono text-zinc-200 tabular-nums">
                      {detail.contracts_pos ? formatINR(detail.contracts_pos.max_amount) : '—'}
                    </div>
                  </div>
                  <div className="panel-subtle p-2.5">
                    <span className="text-[9.5px] font-medium uppercase tracking-[0.1em] text-zinc-500">
                      Total
                    </span>
                    <div className="mt-1 font-mono font-semibold text-[#e4d5b2] tabular-nums">
                      {formatINR(detail.grand_total)}
                    </div>
                  </div>
                </div>
              </SpotlightCard>

              <div className="panel shrink-0 p-5">
                <h2 className="mb-3 flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-zinc-300">
                  <AlertOctagon className="h-3.5 w-3.5 text-amber-400" />
                  Compliance Findings ({flags.length})
                </h2>

                {flags.length === 0 ? (
                  <div className="flex items-center gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-3.5 text-xs text-emerald-200">
                    <ShieldCheck className="h-4.5 w-4.5 shrink-0 text-emerald-400" />
                    All deterministic rule checks and AI contract clause audits passed.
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
                          transition={{ delay: idx * 0.04, ease: EASE_PREMIUM }}
                          className={`relative overflow-hidden rounded-xl border p-3.5 pl-4 ${meta.card}`}
                        >
                          <span className={`absolute inset-y-0 left-0 w-[2px] ${meta.rail}`} />
                          <div className="flex flex-wrap items-center gap-2">
                            <SeverityPill severity={flag.severity} />
                            <span className="font-mono text-xs font-semibold text-white">
                              {flag.flag_type}
                            </span>
                            <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[9.5px] text-zinc-400">
                              {flag.source}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-zinc-200">
                            {flag.description}
                          </p>
                          {flag.evidence_quote && (
                            <div className="mt-2 rounded-lg border border-white/[0.05] bg-black/40 px-2.5 py-1.5 font-mono text-[10.5px] text-zinc-400">
                              Evidence: “{flag.evidence_quote}”
                            </div>
                          )}
                        </motion.div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="panel shrink-0 overflow-hidden">
                <div className="border-b border-white/[0.06] px-5 py-3 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-zinc-300">
                  Extracted Line Items
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.05] bg-black/25 text-[9.5px] uppercase tracking-[0.1em] text-zinc-500">
                        <th className="px-5 py-2.5">Description</th>
                        <th className="px-3 py-2.5 text-right">Qty</th>
                        <th className="px-3 py-2.5 text-right">Unit</th>
                        <th className="px-3 py-2.5 text-right">GST</th>
                        <th className="px-5 py-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.045]">
                      {lineItems.length ? (
                        lineItems.map((item, idx) => (
                          <tr key={idx} className="hover:bg-white/[0.02]">
                            <td className="px-5 py-2.5 text-zinc-200">{item.description}</td>
                            <td className="px-3 py-2.5 text-right font-mono text-zinc-400 tabular-nums">
                              {item.quantity}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-zinc-400 tabular-nums">
                              {formatINR(item.unit_price)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-zinc-500 tabular-nums">
                              {item.tax_rate}%
                            </td>
                            <td className="px-5 py-2.5 text-right font-mono font-medium text-white tabular-nums">
                              {formatINR(item.line_total)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="px-5 py-5 text-center text-zinc-500">
                            No line items extracted.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot className="border-t border-white/[0.07] bg-black/30 text-xs">
                      <tr>
                        <td colSpan={4} className="px-5 py-1.5 text-right text-zinc-500">
                          Subtotal
                        </td>
                        <td className="px-5 py-1.5 text-right font-mono text-zinc-300 tabular-nums">
                          {formatINR(extracted.subtotal)}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="px-5 py-1.5 text-right text-zinc-500">
                          GST Amount
                        </td>
                        <td className="px-5 py-1.5 text-right font-mono text-zinc-300 tabular-nums">
                          {formatINR(extracted.gst_amount)}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="px-5 py-2.5 text-right font-semibold text-white">
                          Printed Grand Total
                        </td>
                        <td className="px-5 py-2.5 text-right font-mono font-semibold text-[#e4d5b2] tabular-nums">
                          {formatINR(detail.grand_total)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              <div className="panel shrink-0 p-5">
                <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-zinc-300">
                  Finance Manager Decision
                </h2>

                <div className="mt-3.5 space-y-3">
                  <div>
                    <label className="text-[11px] text-zinc-500">Reviewer Email</label>
                    <input
                      type="email"
                      value={reviewerEmail}
                      onChange={(e) => setReviewerEmail(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-white/[0.09] bg-[#070709] px-3.5 py-2 text-xs text-white outline-none transition focus:border-[#d4c29a]/60 focus:ring-2 focus:ring-[#d4c29a]/15"
                      placeholder="finance.manager@company.in"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-500">Mandatory Audit Comment *</label>
                    <textarea
                      rows={3}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      className="mt-1 w-full resize-none rounded-xl border border-white/[0.09] bg-[#070709] px-3.5 py-2.5 text-xs text-white outline-none transition focus:border-[#d4c29a]/60 focus:ring-2 focus:ring-[#d4c29a]/15"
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
                            ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200'
                            : 'border-rose-400/25 bg-rose-400/10 text-rose-200'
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

                  <div className="grid gap-2 sm:grid-cols-3">
                    <motion.button
                      whileHover={{ scale: 1.015 }}
                      whileTap={{ scale: 0.965 }}
                      disabled={submitting}
                      onClick={() => submitDecision('APPROVED')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-400/18 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.015 }}
                      whileTap={{ scale: 0.965 }}
                      disabled={submitting}
                      onClick={() => submitDecision('CLARIFICATION_REQUESTED')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/18 disabled:opacity-50"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      Clarify
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.015 }}
                      whileTap={{ scale: 0.965 }}
                      disabled={submitting}
                      onClick={() => submitDecision('REJECTED')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-400/18 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </motion.button>
                  </div>
                </div>

                {logs.length > 0 && (
                  <div className="mt-5 border-t border-white/[0.06] pt-4">
                    <p className="mb-3 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                      Decision Timeline ({logs.length})
                    </p>
                    <div className="relative space-y-2.5 pl-4 before:absolute before:inset-y-1 before:left-1.5 before:w-px before:bg-white/[0.08]">
                      {logs.map((entry) => (
                        <div key={entry.id} className="relative panel-subtle p-3 text-[11px]">
                          <span className="absolute -left-[13px] top-4 h-1.5 w-1.5 rounded-full bg-[#d4c29a]" />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-zinc-200">
                              {entry.action} · <span className="text-[#e4d5b2]">{entry.reviewer_email}</span>
                            </span>
                            <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                              {formatDateTime(entry.created_at)}
                            </span>
                          </div>
                          <p className="mt-1.5 leading-relaxed text-zinc-400">{entry.comment}</p>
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
