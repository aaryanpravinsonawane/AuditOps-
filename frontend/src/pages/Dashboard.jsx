import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Clock,
  FileCheck2,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import api, { formatDateTime, formatDuration, formatINR } from '../api/client'

const STATUS_COLORS = {
  AUTO_APPROVED_READY: '#10b981',
  APPROVED: '#38bdf8',
  NEEDS_REVIEW: '#f59e0b',
  REJECTED: '#f43f5e',
  PENDING: '#94a3b8',
}

const FLAG_BAR_COLORS = {
  MATH_ERROR: '#f43f5e',
  DUPLICATE: '#fb7185',
  PO_EXCEEDED: '#f97316',
  GST_INVALID: '#f59e0b',
  CONTRACT_VIOLATION: '#818cf8',
}

function StatusBadge({ status }) {
  const styles = {
    AUTO_APPROVED_READY: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    APPROVED: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    NEEDS_REVIEW: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    REJECTED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    PENDING: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  }
  const labels = {
    AUTO_APPROVED_READY: 'Auto-Ready',
    APPROVED: 'Approved',
    NEEDS_REVIEW: 'Needs Review',
    REJECTED: 'Rejected',
    PENDING: 'Pending',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        styles[status] || styles.PENDING
      }`}
    >
      {labels[status] || status}
    </span>
  )
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-slate-700/80 bg-[#0b111e] px-3 py-2 text-xs shadow-xl">
      {label && <div className="mb-1 font-medium text-slate-300">{label}</div>}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center gap-2 text-slate-100">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color || entry.payload?.fill || '#38bdf8' }}
          />
          <span className="text-slate-400">{entry.name}:</span>
          <span className="font-semibold tabular-nums">{entry.value}</span>
        </div>
      ))}
    </div>
  )
}

export default function Dashboard({ onNavigate, onSelectInvoice }) {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchSummary = async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/api/analytics/summary')
      setSummary(data)
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          'Unable to load live analytics. Ensure the FastAPI backend and Supabase credentials are configured.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSummary()
  }, [])

  const kpis = [
    {
      title: 'Invoices Audited',
      value: summary ? String(summary.total_audited) : '0',
      subtitle: 'Processed via Hybrid AI pipeline',
      icon: FileCheck2,
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
    {
      title: 'Overbilling Blocked',
      value: summary ? formatINR(summary.overbilling_blocked_inr) : '₹0',
      subtitle: summary
        ? `PO overage ${formatINR(summary.po_overage_inr)} · Dup ${formatINR(summary.duplicate_blocked_inr)}`
        : 'PO cap breaches & duplicates',
      icon: ShieldAlert,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      title: 'Flagged Ratio',
      value: summary ? `${summary.flagged_ratio}%` : '0%',
      subtitle: summary
        ? `${summary.flagged_count} of ${summary.total_audited} invoices flagged`
        : 'Routed to HITL review queue',
      icon: AlertTriangle,
      accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      title: 'Avg Audit Time',
      value: summary ? formatDuration(summary.avg_audit_time_ms) : '0 ms',
      subtitle: 'PyMuPDF + Gemini + Rule Engine',
      icon: Clock,
      accent: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
            <Activity className="h-3.5 w-3.5" />
            Live Compliance Command Center
          </div>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Accounts Payable Audit Overview
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Deterministic Indian GST &amp; PO enforcement paired with Gemini contract clause intelligence.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchSummary}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/70 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => onNavigate('upload')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            Audit New Invoice
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-medium">Backend connection notice</p>
            <p className="mt-0.5 text-xs text-amber-200/80">{error}</p>
          </div>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon
          return (
            <motion.div
              key={kpi.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: idx * 0.05 }}
              className="panel p-5"
            >
              <div className="flex items-start justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {kpi.title}
                </p>
                <div className={`rounded-lg border p-2 ${kpi.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {loading ? (
                  <span className="inline-block h-8 w-24 animate-pulse rounded bg-slate-800" />
                ) : (
                  kpi.value
                )}
              </div>
              <p className="mt-2 truncate text-xs text-slate-400">{kpi.subtitle}</p>
            </motion.div>
          )
        })}
      </div>

      {/* 2 Recharts Visualizations */}
      <div className="grid gap-5 lg:grid-cols-5">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.12 }}
          className="panel p-5 lg:col-span-3"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Findings by Violation Type</h2>
              <p className="text-xs text-slate-400">
                Breakdown across Rule Engine &amp; AI Clause Audit flags
              </p>
            </div>
            <TrendingUp className="h-4 w-4 text-slate-500" />
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={
                  summary?.flags_by_type || [
                    { type: 'Math Error', flag_type: 'MATH_ERROR', count: 0 },
                    { type: 'Duplicate', flag_type: 'DUPLICATE', count: 0 },
                    { type: 'Po Exceeded', flag_type: 'PO_EXCEEDED', count: 0 },
                    { type: 'Gst Invalid', flag_type: 'GST_INVALID', count: 0 },
                    { type: 'Contract Violation', flag_type: 'CONTRACT_VIOLATION', count: 0 },
                  ]
                }
                margin={{ top: 8, right: 12, left: -16, bottom: 8 }}
              >
                <CartesianGrid stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis
                  dataKey="type"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.16)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(56,189,248,0.06)' }} />
                <Bar dataKey="count" name="Flags" radius={[6, 6, 0, 0]} maxBarSize={48}>
                  {(summary?.flags_by_type || []).map((entry) => (
                    <Cell
                      key={entry.flag_type}
                      fill={FLAG_BAR_COLORS[entry.flag_type] || '#38bdf8'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.18 }}
          className="panel flex flex-col p-5 lg:col-span-2"
        >
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-white">Invoice Compliance Split</h2>
            <p className="text-xs text-slate-400">Current workflow status distribution</p>
          </div>

          {summary?.status_breakdown?.length ? (
            <>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.status_breakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={4}
                      stroke="none"
                    >
                      {summary.status_breakdown.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLORS[entry.status] || '#64748b'}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {summary.status_breakdown.map((item) => (
                  <div
                    key={item.status}
                    className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5 text-xs"
                  >
                    <span className="flex items-center gap-2 text-slate-300">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS[item.status] || '#64748b' }}
                      />
                      {item.name}
                    </span>
                    <span className="font-semibold text-white tabular-nums">{item.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 px-6 py-10 text-center">
              <FileCheck2 className="h-8 w-8 text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-300">No invoices audited yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Upload one of the demo PDFs from <code className="text-slate-400">sample_docs/</code> to populate live metrics.
              </p>
            </div>
          )}
        </motion.div>
      </div>

      {/* Recent Audits Table */}
      <div className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent Audited Invoices</h2>
            <p className="text-xs text-slate-400">Click any row to open the split-screen HITL review</p>
          </div>
          <button
            onClick={() => onNavigate('review')}
            className="text-xs font-medium text-sky-400 transition hover:text-sky-300"
          >
            View Review Queue →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800/80 text-xs uppercase tracking-wider text-slate-400">
                <th className="px-5 py-3 font-medium">Invoice #</th>
                <th className="px-5 py-3 font-medium">Vendor</th>
                <th className="px-5 py-3 font-medium">Amount</th>
                <th className="px-5 py-3 font-medium">Risk</th>
                <th className="px-5 py-3 font-medium">Flags</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Audited</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {summary?.recent_invoices?.length ? (
                summary.recent_invoices.map((inv) => (
                  <tr
                    key={inv.id}
                    onClick={() => onSelectInvoice(inv.id)}
                    className="cursor-pointer transition hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5 font-mono text-xs font-medium text-sky-300">
                      {inv.invoice_number || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-slate-200">{inv.vendor_name || '—'}</td>
                    <td className="px-5 py-3.5 font-medium text-white tabular-nums">
                      {formatINR(inv.grand_total)}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      <span
                        className={`font-semibold ${
                          inv.risk_score >= 60
                            ? 'text-rose-400'
                            : inv.risk_score >= 25
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                        }`}
                      >
                        {inv.risk_score}/100
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-300 tabular-nums">
                      {(inv.audit_flags || []).length}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400 tabular-nums">
                      {formatDateTime(inv.created_at)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    No recent audit records found. Start by scanning an invoice in the Upload &amp; Audit tab.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
