import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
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

const SEVERITY_STYLES = {
  CRITICAL: {
    card: 'border-rose-500/35 bg-rose-500/10',
    badge: 'bg-rose-500/20 text-rose-200 border-rose-500/40',
  },
  HIGH: {
    card: 'border-orange-500/35 bg-orange-500/10',
    badge: 'bg-orange-500/20 text-orange-200 border-orange-500/40',
  },
  MEDIUM: {
    card: 'border-amber-500/35 bg-amber-500/10',
    badge: 'bg-amber-500/20 text-amber-200 border-amber-500/40',
  },
  LOW: {
    card: 'border-sky-500/35 bg-sky-500/10',
    badge: 'bg-sky-500/20 text-sky-200 border-sky-500/40',
  },
}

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
        text: `Decision '${action}' logged immutably to audit_logs.`,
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/25 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <Scale className="h-3.5 w-3.5" />
            Human-in-the-Loop (HITL) Workspace
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
            Invoice Review Queue
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Inspect original documents beside extracted line items and severity-ranked compliance flags.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#0b111e] p-1">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                filter === f.key
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Invoice selector strip */}
      <div className="flex gap-2.5 overflow-x-auto pb-1">
        {loadingList ? (
          <div className="flex items-center gap-2 py-2 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading review queue...
          </div>
        ) : invoices.length === 0 ? (
          <div className="panel w-full p-6 text-center text-sm text-slate-400">
            No invoices match the <span className="font-medium text-white">{filter}</span> filter.
          </div>
        ) : (
          invoices.map((inv) => {
            const active = inv.id === selectedId
            return (
              <button
                key={inv.id}
                onClick={() => setSelectedId(inv.id)}
                className={`min-w-[215px] shrink-0 rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-sky-500/60 bg-sky-500/10 shadow-lg shadow-sky-950/50'
                    : 'border-slate-800/90 bg-[#0f1623]/80 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-white">
                    {inv.invoice_number || 'UNTITLED'}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      inv.risk_score >= 60
                        ? 'bg-rose-500/20 text-rose-300'
                        : inv.risk_score >= 25
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {inv.risk_score}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-slate-300">{inv.vendor_name || 'Unknown'}</p>
                <div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums">
                  <span className="font-medium text-slate-200">{formatINR(inv.grand_total)}</span>
                  <span className="text-slate-400">{(inv.audit_flags || []).length} flag(s)</span>
                </div>
              </button>
            )
          })
        )}
      </div>

      {/* Split-Screen HITL Workspace */}
      {detail && (
        <div className="grid gap-5 xl:grid-cols-12">
          {/* Left Pane: Document PDF / Image Preview */}
          <motion.div
            key={`doc-${detail.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="panel flex h-[760px] flex-col overflow-hidden xl:col-span-6"
          >
            <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                <FileText className="h-4 w-4 text-sky-400" />
                Original Document Preview
              </div>
              {detail.file_url && (
                <a
                  href={detail.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-sky-500/50 hover:text-white"
                >
                  Open in new tab
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="flex-1 bg-[#070b13]">
              {!detail.file_url ? (
                <div className="flex h-full items-center justify-center text-sm text-slate-500">
                  No document preview URL attached.
                </div>
              ) : isImageUrl(detail.file_url) ? (
                <div className="flex h-full items-center justify-center overflow-auto p-4">
                  <img
                    src={detail.file_url}
                    alt={detail.invoice_number}
                    className="max-h-full rounded-lg border border-slate-800 object-contain"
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
          </motion.div>

          {/* Right Pane: Structured Data + Flags + HITL Decision */}
          <motion.div
            key={`panel-${detail.id}`}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex h-[760px] flex-col gap-4 overflow-y-auto pr-1 xl:col-span-6"
          >
            {loadingDetail && (
              <div className="panel flex items-center gap-2 p-4 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" /> Refreshing invoice details...
              </div>
            )}

            {/* Summary Header Card */}
            <div className="panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-white">
                      {detail.invoice_number}
                    </span>
                    <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                      {detail.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-300">{detail.vendor_name}</p>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Risk Score
                  </div>
                  <div
                    className={`text-2xl font-extrabold tabular-nums ${
                      detail.risk_score >= 60
                        ? 'text-rose-400'
                        : detail.risk_score >= 25
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                    }`}
                  >
                    {detail.risk_score}/100
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="panel-subtle p-2.5">
                  <span className="text-[10px] uppercase text-slate-400">GSTIN</span>
                  <div className="mt-0.5 truncate font-mono text-[11px] font-medium text-slate-100">
                    {detail.gstin || 'MISSING'}
                  </div>
                </div>
                <div className="panel-subtle p-2.5">
                  <span className="text-[10px] uppercase text-slate-400">Terms</span>
                  <div className="mt-0.5 font-medium text-slate-100">
                    {extracted.payment_terms || '—'}
                  </div>
                </div>
                <div className="panel-subtle p-2.5">
                  <span className="text-[10px] uppercase text-slate-400">PO Cap</span>
                  <div className="mt-0.5 font-medium text-slate-100 tabular-nums">
                    {detail.contracts_pos ? formatINR(detail.contracts_pos.max_amount) : '—'}
                  </div>
                </div>
                <div className="panel-subtle p-2.5">
                  <span className="text-[10px] uppercase text-slate-400">Grand Total</span>
                  <div className="mt-0.5 font-bold text-sky-300 tabular-nums">
                    {formatINR(detail.grand_total)}
                  </div>
                </div>
              </div>
            </div>

            {/* Flags Section */}
            <div className="panel p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                  <AlertOctagon className="h-4 w-4 text-amber-400" />
                  Compliance Findings ({flags.length})
                </h2>
              </div>

              {flags.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
                  All deterministic rule checks and AI contract clause checks passed with zero violations.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {flags.map((flag, idx) => {
                    const style = SEVERITY_STYLES[flag.severity] || SEVERITY_STYLES.LOW
                    return (
                      <div key={flag.id || idx} className={`rounded-xl border p-3 ${style.card}`}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.badge}`}
                          >
                            {flag.severity}
                          </span>
                          <span className="font-mono text-xs font-semibold text-white">
                            {flag.flag_type}
                          </span>
                          <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] text-slate-300">
                            {flag.source}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-100">
                          {flag.description}
                        </p>
                        {flag.evidence_quote && (
                          <p className="mt-1.5 rounded bg-black/25 px-2.5 py-1.5 font-mono text-[11px] text-slate-300">
                            Evidence: “{flag.evidence_quote}”
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Extracted Line Items Table */}
            <div className="panel overflow-hidden">
              <div className="border-b border-slate-800/80 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-300">
                Extracted Line Items
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800/70 text-[10px] uppercase text-slate-400">
                      <th className="px-4 py-2">Description</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Unit</th>
                      <th className="px-3 py-2 text-right">GST</th>
                      <th className="px-4 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {lineItems.length ? (
                      lineItems.map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2.5 text-slate-200">{item.description}</td>
                          <td className="px-3 py-2.5 text-right text-slate-300 tabular-nums">
                            {item.quantity}
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-300 tabular-nums">
                            {formatINR(item.unit_price)}
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-400 tabular-nums">
                            {item.tax_rate}%
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium text-white tabular-nums">
                            {formatINR(item.line_total)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="px-4 py-4 text-center text-slate-500">
                          No line items extracted.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot className="border-t border-slate-800 bg-slate-900/50 text-xs">
                    <tr>
                      <td colSpan={4} className="px-4 py-1.5 text-right text-slate-400">
                        Subtotal
                      </td>
                      <td className="px-4 py-1.5 text-right text-slate-200 tabular-nums">
                        {formatINR(extracted.subtotal)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={4} className="px-4 py-1.5 text-right text-slate-400">
                        GST Amount
                      </td>
                      <td className="px-4 py-1.5 text-right text-slate-200 tabular-nums">
                        {formatINR(extracted.gst_amount)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={4} className="px-4 py-2 text-right font-semibold text-white">
                        Printed Grand Total
                      </td>
                      <td className="px-4 py-2 text-right font-bold text-sky-300 tabular-nums">
                        {formatINR(detail.grand_total)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* HITL Decision Form */}
            <div className="panel p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Finance Manager Decision (Immutable Log)
              </h2>

              <div className="mt-3 space-y-3">
                <div>
                  <label className="text-[11px] font-medium text-slate-400">
                    Reviewer Email
                  </label>
                  <input
                    type="email"
                    value={reviewerEmail}
                    onChange={(e) => setReviewerEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700/80 bg-[#0b111e] px-3 py-2 text-xs text-white outline-none focus:border-sky-500"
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
                    className="mt-1 w-full resize-none rounded-lg border border-slate-700/80 bg-[#0b111e] px-3 py-2 text-xs text-white outline-none focus:border-sky-500"
                    placeholder="Explain rationale for approving, rejecting, or requesting vendor clarification..."
                  />
                </div>

                {feedback.text && (
                  <div
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                      feedback.type === 'success'
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                    }`}
                  >
                    {feedback.type === 'success' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                    )}
                    {feedback.text}
                  </div>
                )}

                <div className="grid gap-2 sm:grid-cols-3">
                  <button
                    disabled={submitting}
                    onClick={() => submitDecision('APPROVED')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    disabled={submitting}
                    onClick={() => submitDecision('CLARIFICATION_REQUESTED')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    Clarify
                  </button>
                  <button
                    disabled={submitting}
                    onClick={() => submitDecision('REJECTED')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>

              {logs.length > 0 && (
                <div className="mt-4 border-t border-slate-800 pt-3">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Decision History ({logs.length})
                  </p>
                  <div className="space-y-2">
                    {logs.map((entry) => (
                      <div key={entry.id} className="panel-subtle p-2.5 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-200">
                            {entry.action} · {entry.reviewer_email}
                          </span>
                          <span className="text-slate-500 tabular-nums">
                            {formatDateTime(entry.created_at)}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-300">{entry.comment}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
