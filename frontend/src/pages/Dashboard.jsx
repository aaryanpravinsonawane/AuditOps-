import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  ChevronRight,
  Clock,
  FileCheck2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import {
  Area,
  AreaChart,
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
import {
  AnimatedNumber,
  EASE_PREMIUM,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  SpotlightCard,
  StatusPill,
} from '../components/ui'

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

function GlassTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-slate-700/80 bg-[#070b14]/95 px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-xl">
      {label && <div className="mb-1.5 font-semibold text-slate-200">{label}</div>}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center gap-2 text-slate-100">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color || entry.payload?.fill || '#38bdf8' }}
          />
          <span className="text-slate-400">{entry.name}:</span>
          <span className="font-mono font-bold tabular-nums">
            {entry.value}
            {suffix}
          </span>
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
      numValue: summary?.total_audited || 0,
      format: (v) => String(Math.round(v)),
      subtitle: 'Processed via Hybrid AI pipeline',
      icon: FileCheck2,
      iconStyle: 'text-sky-300 bg-sky-500/14 border-sky-400/25',
      spotColor: 'rgba(56, 189, 248, 0.16)',
      barColor: 'from-sky-400 to-indigo-500',
    },
    {
      title: 'Overbilling Blocked',
      numValue: summary?.overbilling_blocked_inr || 0,
      format: (v) => formatINR(Math.round(v)),
      subtitle: summary
        ? `PO overage ${formatINR(summary.po_overage_inr)} · Dup ${formatINR(summary.duplicate_blocked_inr)}`
        : 'PO cap breaches & duplicate claims',
      icon: ShieldAlert,
      iconStyle: 'text-emerald-300 bg-emerald-500/14 border-emerald-400/25',
      spotColor: 'rgba(16, 185, 129, 0.15)',
      barColor: 'from-emerald-400 to-teal-500',
    },
    {
      title: 'Flagged Ratio',
      numValue: summary?.flagged_ratio || 0,
      format: (v) => `${v.toFixed(1)}%`,
      subtitle: summary
        ? `${summary.flagged_count} of ${summary.total_audited} invoices escalated`
        : 'Routed to HITL review desk',
      icon: AlertTriangle,
      iconStyle: 'text-amber-300 bg-amber-500/14 border-amber-400/25',
      spotColor: 'rgba(245, 158, 11, 0.15)',
      barColor: 'from-amber-400 to-orange-500',
    },
    {
      title: 'Avg Audit Time',
      numValue: summary?.avg_audit_time_ms || 0,
      format: (v) => formatDuration(v),
      subtitle: 'PyMuPDF + Gemini + Rule Engine',
      icon: Clock,
      iconStyle: 'text-indigo-300 bg-indigo-500/14 border-indigo-400/25',
      spotColor: 'rgba(99, 102, 241, 0.16)',
      barColor: 'from-indigo-400 to-violet-500',
    },
  ]

  const flagsData = summary?.flags_by_type || [
    { type: 'Math Error', flag_type: 'MATH_ERROR', count: 0 },
    { type: 'Duplicate', flag_type: 'DUPLICATE', count: 0 },
    { type: 'Po Exceeded', flag_type: 'PO_EXCEEDED', count: 0 },
    { type: 'Gst Invalid', flag_type: 'GST_INVALID', count: 0 },
    { type: 'Contract Violation', flag_type: 'CONTRACT_VIOLATION', count: 0 },
  ]

  const riskTrendData = summary?.risk_trend || []

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="show"
      className="space-y-6"
    >
      {/* Executive Command Hero */}
      <motion.div
        variants={STAGGER_ITEM}
        className="hero-surface p-6 sm:p-7"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Live Accounts Payable Guardrail
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.03em] text-white sm:text-3xl lg:text-[34px] lg:leading-tight">
              Financial Compliance Command Center
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Real-time verification of Indian GST invoices against Purchase Orders, deterministic
              arithmetic, duplicate ledgers, and Gemini semantic contract clause audits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={fetchSummary}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 py-2.5 text-xs font-semibold text-slate-200 backdrop-blur transition hover:border-slate-500 hover:text-white disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync Metrics
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate('upload')}
              className="btn-premium inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Audit New Invoice
              <ArrowUpRight className="h-3.5 w-3.5" />
            </motion.button>
          </div>
        </div>
      </motion.div>

      {error && (
        <motion.div
          variants={STAGGER_ITEM}
          className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold">Backend connection notice</p>
            <p className="mt-0.5 text-xs text-amber-200/80">{error}</p>
          </div>
        </motion.div>
      )}

      {/* 4 Spotlight KPI Cards */}
      <motion.div
        variants={STAGGER_ITEM}
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <SpotlightCard
              key={kpi.title}
              spotColor={kpi.spotColor}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.22, ease: EASE_PREMIUM }}
              className="p-5"
            >
              <div className="flex items-start justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-slate-400">
                  {kpi.title}
                </p>
                <div className={`rounded-xl border p-2 ${kpi.iconStyle}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>

              <div className="mt-4 text-3xl font-extrabold tracking-[-0.03em] text-white tabular-nums">
                {loading ? (
                  <div className="skeleton-shimmer h-9 w-28 rounded-lg" />
                ) : (
                  <AnimatedNumber value={kpi.numValue} format={kpi.format} />
                )}
              </div>

              <p className="mt-2 truncate text-xs text-slate-400">{kpi.subtitle}</p>
              <div className={`mt-4 h-0.5 w-12 rounded-full bg-gradient-to-r ${kpi.barColor} opacity-80`} />
            </SpotlightCard>
          )
        })}
      </motion.div>

      {/* Primary Charts Row */}
      <motion.div variants={STAGGER_ITEM} className="grid gap-5 lg:grid-cols-5">
        <SpotlightCard className="p-5 lg:col-span-3" spotColor="rgba(99,102,241,0.1)">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">
                Findings by Violation Type
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Distribution across deterministic Rule Engine &amp; AI Clause Audit flags
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/60 text-slate-400">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={flagsData} margin={{ top: 10, right: 12, left: -18, bottom: 8 }}>
                <defs>
                  {flagsData.map((entry) => {
                    const color = FLAG_BAR_COLORS[entry.flag_type] || '#38bdf8'
                    return (
                      <linearGradient
                        key={entry.flag_type}
                        id={`bar-${entry.flag_type}`}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop offset="0%" stopColor={color} stopOpacity={1} />
                        <stop offset="100%" stopColor={color} stopOpacity={0.35} />
                      </linearGradient>
                    )
                  })}
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="type"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.14)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<GlassTooltip />} cursor={{ fill: 'rgba(56,189,248,0.05)' }} />
                <Bar
                  dataKey="count"
                  name="Flags"
                  radius={[8, 8, 2, 2]}
                  maxBarSize={48}
                  animationDuration={900}
                >
                  {flagsData.map((entry) => (
                    <Cell
                      key={entry.flag_type}
                      fill={`url(#bar-${entry.flag_type})`}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SpotlightCard>

        <SpotlightCard className="flex flex-col p-5 lg:col-span-2" spotColor="rgba(16,185,129,0.1)">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">
                Compliance Status Split
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">Live workflow state breakdown</p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/60 text-slate-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>

          {summary?.status_breakdown?.length ? (
            <>
              <div className="relative h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.status_breakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={90}
                      paddingAngle={4}
                      stroke="rgba(6,9,17,0.8)"
                      strokeWidth={2}
                      animationDuration={900}
                    >
                      {summary.status_breakdown.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLORS[entry.status] || '#64748b'}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<GlassTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-extrabold text-white tabular-nums">
                    {summary.total_audited}
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                    Total
                  </span>
                </div>
              </div>

              <div className="mt-auto grid grid-cols-2 gap-2 pt-2">
                {summary.status_breakdown.map((item) => (
                  <div
                    key={item.status}
                    className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/45 px-3 py-2 text-xs"
                  >
                    <span className="flex items-center gap-2 text-slate-300">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS[item.status] || '#64748b' }}
                      />
                      {item.name}
                    </span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800/90 bg-slate-950/30 px-6 py-10 text-center">
              <FileCheck2 className="h-8 w-8 text-slate-600" />
              <p className="mt-3 text-sm font-semibold text-slate-300">No audits yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Upload your demo PDFs to unlock live status distribution metrics.
              </p>
            </div>
          )}
        </SpotlightCard>
      </motion.div>

      {/* Risk Trend Area Chart (when data exists) */}
      {riskTrendData.length > 0 && (
        <motion.div variants={STAGGER_ITEM}>
          <SpotlightCard className="p-5" spotColor="rgba(56,189,248,0.1)">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold tracking-tight text-white">
                  Invoice Risk Score Trajectory
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Sequential risk scores (0–100) across the latest audited invoices
                </p>
              </div>
              <Activity className="h-4 w-4 text-sky-400" />
            </div>

            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={riskTrendData} margin={{ top: 8, right: 16, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="riskFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 4" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    axisLine={{ stroke: 'rgba(148,163,184,0.14)' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<GlassTooltip suffix="/100" />} />
                  <Area
                    type="monotone"
                    dataKey="risk_score"
                    name="Risk Score"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#riskFill)"
                    activeDot={{ r: 5, fill: '#38bdf8', stroke: '#060911', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </SpotlightCard>
        </motion.div>
      )}

      {/* Recent Audited Invoices Table */}
      <motion.div variants={STAGGER_ITEM} className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800/70 px-6 py-4">
          <div>
            <h2 className="text-sm font-bold tracking-tight text-white">
              Recent Audited Invoices
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Select any record to inspect inside the split-screen HITL Review Queue
            </p>
          </div>
          <button
            onClick={() => onNavigate('review')}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-500/25 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20"
          >
            Open Queue
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800/70 bg-slate-950/30 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                <th className="px-6 py-3">Invoice #</th>
                <th className="px-5 py-3">Vendor</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Risk Index</th>
                <th className="px-5 py-3">Flags</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-6 py-3 text-right">Audited</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {summary?.recent_invoices?.length ? (
                summary.recent_invoices.map((inv) => {
                  const score = Number(inv.risk_score || 0)
                  const barColor =
                    score >= 60 ? 'bg-rose-500' : score >= 25 ? 'bg-amber-400' : 'bg-emerald-400'
                  const textColor =
                    score >= 60 ? 'text-rose-400' : score >= 25 ? 'text-amber-300' : 'text-emerald-400'
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => onSelectInvoice(inv.id)}
                      className="group cursor-pointer transition-colors hover:bg-sky-500/[0.05]"
                    >
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-sky-300">
                        {inv.invoice_number || '—'}
                      </td>
                      <td className="px-5 py-4 text-[13px] font-medium text-slate-200">
                        {inv.vendor_name || '—'}
                      </td>
                      <td className="px-5 py-4 font-mono text-xs font-bold text-white tabular-nums">
                        {formatINR(inv.grand_total)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-800">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(100, score)}%` }}
                              transition={{ duration: 0.7, ease: EASE_PREMIUM }}
                              className={`h-full rounded-full ${barColor}`}
                            />
                          </div>
                          <span className={`font-mono text-xs font-bold tabular-nums ${textColor}`}>
                            {score}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-300 tabular-nums">
                        {(inv.audit_flags || []).length}
                      </td>
                      <td className="px-5 py-4">
                        <StatusPill status={inv.status} />
                      </td>
                      <td className="px-6 py-4 text-right text-xs text-slate-400 tabular-nums">
                        <span className="inline-flex items-center gap-2">
                          {formatDateTime(inv.created_at)}
                          <ChevronRight className="h-3.5 w-3.5 text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-400" />
                        </span>
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center text-sm text-slate-500">
                    No audit records found yet. Launch your first scan in{' '}
                    <button
                      onClick={() => onNavigate('upload')}
                      className="font-semibold text-sky-400 hover:text-sky-300"
                    >
                      Upload &amp; Audit
                    </button>
                    .
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </motion.div>
  )
}
