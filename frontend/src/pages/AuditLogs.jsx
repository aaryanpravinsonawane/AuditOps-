import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { History, RefreshCw, Search, ShieldCheck } from 'lucide-react'
import api, { formatDateTime } from '../api/client'

const ACTION_BADGE = {
  APPROVED: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  REJECTED: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
  CLARIFICATION_REQUESTED: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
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

  const visibleLogs = logs.filter((entry) => {
    if (actionFilter !== 'ALL' && entry.action !== actionFilter) return false
    if (!search.trim()) return true
    const q = search.trim().toLowerCase()
    const inv = entry.invoices || {}
    return [
      entry.reviewer_email,
      entry.action,
      entry.comment,
      inv.invoice_number,
      inv.vendor_name,
    ]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q))
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Immutable Compliance Trail
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">Audit Logs</h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Searchable record of every human-in-the-loop Finance Manager decision and comment.
          </p>
        </div>

        <button
          onClick={fetchLogs}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/70 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Ledger
        </button>
      </div>

      {/* Controls */}
      <div className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reviewer, invoice #, vendor, or comment..."
            className="w-full rounded-lg border border-slate-700/80 bg-[#0b111e] py-2 pl-9 pr-3 text-xs text-white outline-none transition focus:border-sky-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { key: 'ALL', label: 'All Actions' },
            { key: 'APPROVED', label: 'Approved' },
            { key: 'CLARIFICATION_REQUESTED', label: 'Clarification' },
            { key: 'REJECTED', label: 'Rejected' },
          ].map((btn) => (
            <button
              key={btn.key}
              onClick={() => setActionFilter(btn.key)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                actionFilter === btn.key
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                  : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="panel overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800/80 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="px-5 py-3.5 font-medium">Timestamp</th>
                <th className="px-5 py-3.5 font-medium">Invoice</th>
                <th className="px-5 py-3.5 font-medium">Reviewer</th>
                <th className="px-5 py-3.5 font-medium">Action</th>
                <th className="px-5 py-3.5 font-medium">Mandatory Comment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    Loading compliance trail...
                  </td>
                </tr>
              ) : visibleLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <History className="mx-auto h-7 w-7 text-slate-600" />
                    <p className="mt-2 text-sm font-medium text-slate-300">No audit logs found</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Submit an Approve, Reject, or Clarification decision inside the Review Queue.
                    </p>
                  </td>
                </tr>
              ) : (
                visibleLogs.map((entry) => {
                  const inv = entry.invoices || {}
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => entry.invoice_id && onSelectInvoice?.(entry.invoice_id)}
                      className="cursor-pointer transition hover:bg-slate-800/40"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-400 tabular-nums">
                        {formatDateTime(entry.created_at)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-mono font-medium text-sky-300">
                          {inv.invoice_number || entry.invoice_id?.slice(0, 8)}
                        </div>
                        <div className="text-[11px] text-slate-500">{inv.vendor_name || ''}</div>
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-200">
                        {entry.reviewer_email}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                            ACTION_BADGE[entry.action] || 'border-slate-700 text-slate-300'
                          }`}
                        >
                          {entry.action}
                        </span>
                      </td>
                      <td className="max-w-md px-5 py-3.5 leading-relaxed text-slate-300">
                        {entry.comment}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  )
}
