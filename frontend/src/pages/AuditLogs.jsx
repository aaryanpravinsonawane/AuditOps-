import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import {
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  History,
  RefreshCw,
  Search,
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
    cls: 'border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-300',
    dot: 'bg-emerald-400',
    label: 'Approved',
  },
  REJECTED: {
    cls: 'border-rose-400/25 bg-rose-400/[0.08] text-rose-300',
    dot: 'bg-rose-400',
    label: 'Rejected',
  },
  CLARIFICATION_REQUESTED: {
    cls: 'border-amber-400/25 bg-amber-400/[0.08] text-amber-300',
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

export default function AuditLogs({ selectedMonth = 'ALL', onSelectInvoice }) {
  const [logs, setLogs] = useState([])
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchLogs = async () => {
    setLoading(true)
    setError('')
    try {
      const params = selectedMonth !== 'ALL' ? { month: selectedMonth } : {}
      const { data } = await api.get('/api/audit-logs', { params })
      setLogs(data || [])
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load immutable audit logs.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLogs()
  }, [selectedMonth])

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
      className="space-y-5"
    >
      <motion.div
        variants={STAGGER_ITEM}
        className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <div className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#d4c29a]">
            Immutable Compliance Trail
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.035em] text-white sm:text-3xl">
            Audit Logs
          </h1>
          <p className="mt-0.5 text-[13.5px] text-zinc-400">
            Tamper-evident ledger of every Finance Manager decision, reviewer identity, and justification.
          </p>
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={fetchLogs}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.06] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Ledger
        </motion.button>
      </motion.div>

      <motion.div variants={STAGGER_ITEM} className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Decisions', value: counts.total, icon: History, tone: 'text-zinc-200' },
          { label: 'Approved', value: counts.approved, icon: CheckCircle2, tone: 'text-emerald-400' },
          { label: 'Clarifications', value: counts.clarify, icon: HelpCircle, tone: 'text-amber-400' },
          { label: 'Rejected', value: counts.rejected, icon: XCircle, tone: 'text-rose-400' },
        ].map((item) => {
          const Icon = item.icon
          return (
            <SpotlightCard key={item.label} className="flex items-center justify-between p-4">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.11em] text-zinc-500">
                  {item.label}
                </p>
                <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
                  <AnimatedNumber value={item.value} />
                </p>
              </div>
              <Icon className={`h-4 w-4 ${item.tone}`} strokeWidth={1.75} />
            </SpotlightCard>
          )
        })}
      </motion.div>

      <motion.div
        variants={STAGGER_ITEM}
        className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reviewer, invoice #, vendor, or comment..."
            className="w-full rounded-xl border border-white/[0.09] bg-[#070709] py-2.5 pl-10 pr-8 text-xs text-white outline-none transition focus:border-[#d4c29a]/60 focus:ring-2 focus:ring-[#d4c29a]/15"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-500 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-white/[0.075] bg-black/50 p-1">
          {FILTERS.map((btn) => {
            const active = actionFilter === btn.key
            return (
              <button
                key={btn.key}
                onClick={() => setActionFilter(btn.key)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active ? 'text-zinc-950' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="logs-filter-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-zinc-100"
                  />
                )}
                <span className="relative z-10">{btn.label}</span>
              </button>
            )
          })}
        </div>
      </motion.div>

      {error && (
        <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <motion.div variants={STAGGER_ITEM} className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.06] bg-black/25 text-[10px] font-medium uppercase tracking-[0.11em] text-zinc-500">
                <th className="px-6 py-3.5">Timestamp</th>
                <th className="px-5 py-3.5">Invoice</th>
                <th className="px-5 py-3.5">Reviewer</th>
                <th className="px-5 py-3.5">Action</th>
                <th className="px-6 py-3.5">Mandatory Audit Comment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.045]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-zinc-500">
                    Loading compliance trail...
                  </td>
                </tr>
              ) : visibleLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-14 text-center">
                    <History className="mx-auto h-7 w-7 text-zinc-600" />
                    <p className="mt-3 text-sm font-medium text-zinc-300">No audit logs found</p>
                    <p className="mt-1 text-xs text-zinc-500">
                      Submit an Approve, Clarify, or Reject decision in the Review Queue to record an entry.
                    </p>
                  </td>
                </tr>
              ) : (
                visibleLogs.map((entry) => {
                  const inv = entry.invoices || {}
                  const meta = ACTION_META[entry.action] || {
                    cls: 'border-zinc-700 text-zinc-300',
                    dot: 'bg-zinc-400',
                    label: entry.action,
                  }
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => entry.invoice_id && onSelectInvoice?.(entry.invoice_id)}
                      className="group cursor-pointer transition-colors hover:bg-white/[0.03]"
                    >
                      <td className="whitespace-nowrap px-6 py-4 font-mono text-[11px] text-zinc-500 tabular-nums">
                        {formatDateTime(entry.created_at)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-mono font-medium text-zinc-100">
                          {inv.invoice_number || entry.invoice_id?.slice(0, 8)}
                        </div>
                        <div className="text-[11px] text-zinc-500">{inv.vendor_name || ''}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full border border-white/10 bg-zinc-900 font-mono text-[9.5px] font-semibold text-[#e4d5b2]">
                            {initials(entry.reviewer_email)}
                          </span>
                          <span className="font-medium text-zinc-200">{entry.reviewer_email}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium ${meta.cls}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>
                      </td>
                      <td className="max-w-md px-6 py-4 leading-relaxed text-zinc-400">
                        <span className="inline-flex items-center justify-between gap-2">
                          <span>{entry.comment}</span>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-700 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-300" />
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
