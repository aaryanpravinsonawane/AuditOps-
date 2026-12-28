import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import {
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  History,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react'
import api, { formatDateTime } from '../api/client'
import {
  AnimatedNumber,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  SpotlightCard,
} from '../components/ui'

const ACTION_META = {
  APPROVED: {
    cls: 'border-emerald-400/30 bg-emerald-500/12 text-emerald-300',
    dot: 'bg-emerald-400',
    label: 'Approved',
  },
  REJECTED: {
    cls: 'border-rose-400/30 bg-rose-500/12 text-rose-300',
    dot: 'bg-rose-400',
    label: 'Rejected',
  },
  CLARIFICATION_REQUESTED: {
    cls: 'border-amber-400/30 bg-amber-500/12 text-amber-300',
    dot: 'bg-amber-400',
    label: 'Clarification',
  },
}

const FILTERS = [
  { key: 'ALL', label: 'All Actions' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'CLARIFICATION_REQUESTED', label: 'Clarification' },
  { key: 'REJECTED', label: 'Rejected' },
]

function initials(email = '') {
  const name = email.split('@')[0] || 'FM'
  const parts = name.split(/[._-]/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

export default function AuditLogs({ onSelectInvoice }) {
  const [logs, setLogs] = useState([])
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchLogs = async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/api/audit-logs')
      setLogs(data || [])
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load immutable audit logs.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLogs()
  }, [])

  const counts = {
    total: logs.length,
    approved: logs.filter((l) => l.action === 'APPROVED').length,
    clarify: logs.filter((l) => l.action === 'CLARIFICATION_REQUESTED').length,
    rejected: logs.filter((l) => l.action === 'REJECTED').length,
  }

  const visibleLogs = logs.filter((entry) => {
    if (actionFilter !== 'ALL' && entry.action !== actionFilter) return false
    if (!search.trim()) return true
    const q = search.trim().toLowerCase()
    const inv = entry.invoices || {}
    return [entry.reviewer_email, entry.action, entry.comment, inv.invoice_number, inv.vendor_name]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q))
  })

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="show"
      className="space-y-6"
    >
      <motion.div
        variants={STAGGER_ITEM}
        className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Immutable Compliance Trail
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-white sm:text-3xl">
            Audit Logs
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Tamper-evident ledger of every Finance Manager decision, reviewer identity, and justification.
          </p>
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={fetchLogs}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Ledger
        </motion.button>
      </motion.div>

      {/* Summary KPI Strip */}
      <motion.div variants={STAGGER_ITEM} className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Decisions', value: counts.total, icon: History, tone: 'text-sky-300 bg-sky-500/12 border-sky-400/25' },
          { label: 'Approved', value: counts.approved, icon: CheckCircle2, tone: 'text-emerald-300 bg-emerald-500/12 border-emerald-400/25' },
          { label: 'Clarifications', value: counts.clarify, icon: HelpCircle, tone: 'text-amber-300 bg-amber-500/12 border-amber-400/25' },
          { label: 'Rejected', value: counts.rejected, icon: XCircle, tone: 'text-rose-300 bg-rose-500/12 border-rose-400/25' },
        ].map((item) => {
          const Icon = item.icon
          return (
            <SpotlightCard key={item.label} className="flex items-center justify-between p-4">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-slate-400">
                  {item.label}
                </p>
                <p className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
                  <AnimatedNumber value={item.value} />
                </p>
              </div>
              <div className={`rounded-xl border p-2.5 ${item.tone}`}>
                <Icon className="h-4 w-4" />
              </div>
            </SpotlightCard>
          )
        })}
      </motion.div>

      {/* Search & Segmented Action Filter */}
      <motion.div
        variants={STAGGER_ITEM}
        className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reviewer, invoice #, vendor, or comment..."
            className="w-full rounded-xl border border-slate-700/80 bg-[#070b14] py-2.5 pl-10 pr-8 text-xs text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-500 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-800/90 bg-[#070b14]/90 p-1">
          {FILTERS.map((btn) => {
            const active = actionFilter === btn.key
            return (
              <button
                key={btn.key}
                onClick={() => setActionFilter(btn.key)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="logs-filter-pill"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 rounded-lg border border-sky-400/30 bg-sky-500/20"
                  />
                )}
                <span className="relative z-10">{btn.label}</span>
              </button>
            )
          })}
        </div>
      </motion.div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Ledger Table */}
      <motion.div variants={STAGGER_ITEM} className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800/70 bg-slate-950/35 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                <th className="px-6 py-3.5">Timestamp</th>
                <th className="px-5 py-3.5">Invoice</th>
                <th className="px-5 py-3.5">Reviewer</th>
                <th className="px-5 py-3.5">Action</th>
                <th className="px-6 py-3.5">Mandatory Audit Comment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    Loading compliance trail...
                  </td>
                </tr>
              ) : visibleLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-14 text-center">
                    <History className="mx-auto h-8 w-8 text-slate-600" />
                    <p className="mt-3 text-sm font-semibold text-slate-300">No audit logs found</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Submit an Approve, Clarify, or Reject decision in the Review Queue to record an immutable log entry.
                    </p>
                  </td>
                </tr>
              ) : (
                visibleLogs.map((entry) => {
                  const inv = entry.invoices || {}
                  const meta = ACTION_META[entry.action] || {
                    cls: 'border-slate-700 text-slate-300',
                    dot: 'bg-slate-400',
                    label: entry.action,
                  }
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => entry.invoice_id && onSelectInvoice?.(entry.invoice_id)}
                      className="group cursor-pointer transition-colors hover:bg-sky-500/[0.05]"
                    >
                      <td className="whitespace-nowrap px-6 py-4 font-mono text-[11px] text-slate-400 tabular-nums">
                        {formatDateTime(entry.created_at)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-mono font-bold text-sky-300">
                          {inv.invoice_number || entry.invoice_id?.slice(0, 8)}
                        </div>
                        <div className="text-[11px] text-slate-500">{inv.vendor_name || ''}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-gradient-to-br from-slate-800 to-slate-900 font-mono text-[10px] font-bold text-sky-300">
                            {initials(entry.reviewer_email)}
                          </span>
                          <span className="font-medium text-slate-200">{entry.reviewer_email}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${meta.cls}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>
                      </td>
                      <td className="max-w-md px-6 py-4 leading-relaxed text-slate-300">
                        <span className="inline-flex items-center justify-between gap-2">
                          <span>{entry.comment}</span>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-400" />
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </motion.div>
  )
}
