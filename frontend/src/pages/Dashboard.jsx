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
import api, { formatDateTime, formatDuration, formatINR, formatMonthLabel } from '../api/client'
import {
  AnimatedNumber,
  EASE_PREMIUM,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  SpotlightCard,
  StatusPill,
} from '../components/ui'

const STATUS_COLORS = {
  AUTO_APPROVED_READY: '#34d399',
  APPROVED: '#e4e4e7',
  NEEDS_REVIEW: '#fbbf24',
  REJECTED: '#fb7185',
  PENDING: '#71717a',
}

const FLAG_BAR_COLORS = {
  MATH_ERROR: '#fb7185',
  DUPLICATE: '#f43f5e',
  PO_EXCEEDED: '#f59e0b',
  GST_INVALID: '#d4c29a',
  CONTRACT_VIOLATION: '#a1a1aa',
}

function GlassTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-white/12 bg-[#0a0a0d]/95 px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-xl">
      {label && <div className="mb-1.5 font-medium text-zinc-200">{label}</div>}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center gap-2 text-zinc-100">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color || entry.payload?.fill || '#d4c29a' }}
          />
          <span className="text-zinc-400">{entry.name}:</span>
          <span className="font-mono font-semibold tabular-nums">
            {entry.value}
            {suffix}
          </span>
        </div>
      ))}
    </div>
  )
}

export default function Dashboard({ organization, selectedMonth = 'ALL', onSelectMonth, onNavigate, onSelectInvoice }) {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchSummary = async () => {
    setLoading(true)
    setError('')
    try {
      const params = selectedMonth !== 'ALL' ? { month: selectedMonth } : {}
      const { data } = await api.get('/api/analytics/summary', { params })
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
  }, [selectedMonth, organization?.id])

  const kpis = [
    {
      title: 'Invoices Audited',
      numValue: summary?.total_audited || 0,
      format: (v) => String(Math.round(v)),
      subtitle: 'Hybrid AI + rule pipeline',
      icon: FileCheck2,
      iconTone: 'text-zinc-200',
      valueTone: 'text-white',
    },
    {
      title: 'Overbilling Blocked',
      numValue: summary?.overbilling_blocked_inr || 0,
      format: (v) => formatINR(Math.round(v)),
      subtitle: summary
        ? `PO ${formatINR(summary.po_overage_inr)} · Dup ${formatINR(summary.duplicate_blocked_inr)}`
        : 'PO overages & duplicate claims',
      icon: ShieldAlert,
      iconTone: 'text-emerald-400',
      valueTone: 'text-emerald-300',
    },
    {
      title: 'Flagged Ratio',
      numValue: summary?.flagged_ratio || 0,
      format: (v) => `${v.toFixed(1)}%`,
      subtitle: summary
        ? `${summary.flagged_count} of ${summary.total_audited} escalated`
        : 'Routed to HITL review desk',
      icon: AlertTriangle,
      iconTone: 'text-amber-400',
      valueTone: 'text-white',
    },
    {
      title: 'Avg Audit Time',
      numValue: summary?.avg_audit_time_ms || 0,
      format: (v) => formatDuration(v),
      subtitle: 'PyMuPDF · Gemini · Rules',
      icon: Clock,
      iconTone: 'text-[#d4c29a]',
      valueTone: 'text-white',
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
  const monthlyData = summary?.monthly_breakdown || []

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="show"
      className="space-y-5"
    >
      {/* Quiet Luxury Hero Header */}
      <motion.div variants={STAGGER_ITEM} className="hero-surface px-6 py-6 sm:px-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-medium text-emerald-400">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="uppercase tracking-[0.12em]">
                {organization?.industry || 'Enterprise'} · {formatMonthLabel(selectedMonth)}
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-semibold tracking-[-0.035em] text-white sm:text-3xl lg:text-[32px]">
              {organization?.name || 'Financial Compliance Command Center'}
            </h1>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-400">
              {organization?.compliance_focus ||
                'Automated Indian GST invoice verification pairing deterministic Python controls with semantic Gemini contract clause intelligence.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={fetchSummary}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.06] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate('upload')}
              className="btn-premium inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              Audit New Invoice
              <ArrowUpRight className="h-3.5 w-3.5" />
            </motion.button>
          </div>
        </div>
      </motion.div>

      {error && (
        <motion.div
          variants={STAGGER_ITEM}
          className="flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.07] px-4 py-3 text-sm text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-medium">Backend connection notice</p>
            <p className="mt-0.5 text-xs text-amber-200/80">{error}</p>
          </div>
        </motion.div>
      )}

      {/* 4 Luxury Minimal KPI Cards */}
      <motion.div
        variants={STAGGER_ITEM}
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <SpotlightCard
              key={kpi.title}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.22, ease: EASE_PREMIUM }}
              className="p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-[10.5px] font-medium uppercase tracking-[0.11em] text-zinc-500">
                  {kpi.title}
                </p>
                <Icon className={`h-4 w-4 ${kpi.iconTone}`} strokeWidth={1.75} />
              </div>

              <div
                className={`mt-4 text-[30px] font-semibold tracking-[-0.04em] tabular-nums leading-none ${kpi.valueTone}`}
              >
                {loading ? (
                  <div className="skeleton-shimmer h-8 w-28 rounded-md" />
                ) : (
                  <AnimatedNumber value={kpi.numValue} format={kpi.format} />
                )}
              </div>

              <p className="mt-3 truncate text-[11.5px] text-zinc-500">{kpi.subtitle}</p>
            </SpotlightCard>
          )
        })}
      </motion.div>

      {/* Primary Charts Row */}
      <motion.div variants={STAGGER_ITEM} className="grid gap-4 lg:grid-cols-5">
        <SpotlightCard className="p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-[13.5px] font-semibold tracking-tight text-white">
                Findings by Violation Type
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Rule engine &amp; AI clause audit detections
              </p>
            </div>
            <TrendingUp className="h-4 w-4 text-zinc-600" strokeWidth={1.75} />
          </div>

          <div className="h-[248px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={flagsData} margin={{ top: 8, right: 8, left: -20, bottom: 4 }}>
                <defs>
                  {flagsData.map((entry) => {
                    const color = FLAG_BAR_COLORS[entry.flag_type] || '#d4c29a'
                    return (
                      <linearGradient
                        key={entry.flag_type}
                        id={`bar-${entry.flag_type}`}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop offset="0%" stopColor={color} stopOpacity={0.95} />
                        <stop offset="100%" stopColor={color} stopOpacity={0.18} />
                      </linearGradient>
                    )
                  })}
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis
                  dataKey="type"
                  tick={{ fill: '#71717a', fontSize: 10.5 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#71717a', fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<GlassTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                <Bar
                  dataKey="count"
                  name="Flags"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={42}
                  animationDuration={850}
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

        <SpotlightCard className="flex flex-col p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-[13.5px] font-semibold tracking-tight text-white">
                Compliance Status Split
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">Current workflow distribution</p>
            </div>
            <ShieldCheck className="h-4 w-4 text-zinc-600" strokeWidth={1.75} />
          </div>

          {summary?.status_breakdown?.length ? (
            <>
              <div className="relative h-[185px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.status_breakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={78}
                      paddingAngle={3}
                      stroke="rgba(5,5,7,0.9)"
                      strokeWidth={2}
                      animationDuration={850}
                    >
                      {summary.status_breakdown.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLORS[entry.status] || '#71717a'}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<GlassTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-semibold text-white tabular-nums">
                    {summary.total_audited}
                  </span>
                  <span className="text-[9px] font-medium uppercase tracking-[0.14em] text-zinc-500">
                    Total
                  </span>
                </div>
              </div>

              <div className="mt-auto grid grid-cols-2 gap-1.5 pt-2">
                {summary.status_breakdown.map((item) => (
                  <div
                    key={item.status}
                    className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="flex items-center gap-2 text-zinc-400">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS[item.status] || '#71717a' }}
                      />
                      {item.name}
                    </span>
                    <span className="font-mono font-semibold text-zinc-100 tabular-nums">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] bg-white/[0.015] px-6 py-8 text-center">
              <FileCheck2 className="h-7 w-7 text-zinc-600" />
              <p className="mt-2.5 text-xs font-medium text-zinc-300">No audits yet</p>
              <p className="mt-1 text-[11px] text-zinc-500">
                Upload demo invoices to populate live breakdown charts.
              </p>
            </div>
          )}
        </SpotlightCard>
      </motion.div>

      {/* Monthly Audits Cycle Breakdown */}
      {monthlyData.length > 0 && (
        <motion.div variants={STAGGER_ITEM} className="panel overflow-hidden p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[13.5px] font-semibold tracking-tight text-white">
                Monthly Audit Cycles
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Click any month pill to filter KPIs, Review Queue, and Audit Logs
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => onSelectMonth?.('ALL')}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  selectedMonth === 'ALL'
                    ? 'border-zinc-200 bg-zinc-100 text-zinc-950'
                    : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white'
                }`}
              >
                All Months
              </button>
              {monthlyData.map((m) => (
                <button
                  key={m.month}
                  onClick={() => onSelectMonth?.(m.month)}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                    selectedMonth === m.month
                      ? 'border-[#d4c29a]/60 bg-[#d4c29a]/15 text-[#e4d5b2]'
                      : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white'
                  }`}
                >
                  {m.label} ({m.audited})
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {monthlyData.map((m) => (
              <div
                key={m.month}
                onClick={() => onSelectMonth?.(m.month)}
                className={`panel-subtle cursor-pointer p-3.5 transition hover:border-white/20 ${
                  selectedMonth === m.month ? 'border-[#d4c29a]/50' : ''
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">{m.label}</span>
                  <span className="font-mono text-[10.5px] text-zinc-400">
                    {m.audited} audited
                  </span>
                </div>
                <div className="mt-2 font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                  {formatINR(m.blocked_inr)} blocked
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500 tabular-nums">
                  <span>Spend {formatINR(m.spend_inr)}</span>
                  <span className="text-amber-300">{m.flagged} flagged</span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Risk Trend Trajectory */}
      {riskTrendData.length > 0 && (
        <motion.div variants={STAGGER_ITEM}>
          <SpotlightCard className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-[13.5px] font-semibold tracking-tight text-white">
                  Risk Score Trajectory
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Sequential risk index across recent invoices (0–100)
                </p>
              </div>
              <Activity className="h-4 w-4 text-[#d4c29a]" strokeWidth={1.75} />
            </div>

            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={riskTrendData} margin={{ top: 6, right: 14, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="riskChampagne" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#d4c29a" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#d4c29a" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#71717a', fontSize: 10.5 }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: '#71717a', fontSize: 10.5 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<GlassTooltip suffix="/100" />} />
                  <Area
                    type="monotone"
                    dataKey="risk_score"
                    name="Risk Score"
                    stroke="#d4c29a"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#riskChampagne)"
                    activeDot={{ r: 4.5, fill: '#f4f4f5', stroke: '#d4c29a', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </SpotlightCard>
        </motion.div>
      )}

      {/* Recent Audited Invoices Ledger */}
      <motion.div variants={STAGGER_ITEM} className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-4">
          <div>
            <h2 className="text-[13.5px] font-semibold tracking-tight text-white">
              Recent Audited Invoices
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Click any entry to inspect inside the split-screen Review Queue
            </p>
          </div>
          <button
            onClick={() => onNavigate('review')}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.06]"
          >
            Open Queue
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.055] bg-black/25 text-[10px] font-medium uppercase tracking-[0.11em] text-zinc-500">
                <th className="px-6 py-3">Invoice</th>
                <th className="px-5 py-3">Vendor</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Risk Index</th>
                <th className="px-5 py-3">Flags</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-6 py-3 text-right">Audited</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.045]">
              {summary?.recent_invoices?.length ? (
                summary.recent_invoices.map((inv) => {
                  const score = Number(inv.risk_score || 0)
                  const barColor =
                    score >= 60 ? 'bg-rose-400' : score >= 25 ? 'bg-amber-400' : 'bg-emerald-400'
                  const textColor =
                    score >= 60 ? 'text-rose-300' : score >= 25 ? 'text-amber-300' : 'text-emerald-300'
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => onSelectInvoice(inv.id)}
                      className="group cursor-pointer transition-colors hover:bg-white/[0.03]"
                    >
                      <td className="px-6 py-3.5 font-mono text-xs font-medium text-zinc-100">
                        {inv.invoice_number || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-[13px] text-zinc-300">
                        {inv.vendor_name || '—'}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs font-medium text-white tabular-nums">
                        {formatINR(inv.grand_total)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="h-[3px] w-16 overflow-hidden rounded-full bg-white/[0.08]">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(100, score)}%` }}
                              transition={{ duration: 0.7, ease: EASE_PREMIUM }}
                              className={`h-full rounded-full ${barColor}`}
                            />
                          </div>
                          <span className={`font-mono text-xs font-semibold tabular-nums ${textColor}`}>
                            {score}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-zinc-400 tabular-nums">
                        {(inv.audit_flags || []).length}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusPill status={inv.status} />
                      </td>
                      <td className="px-6 py-3.5 text-right text-xs text-zinc-500 tabular-nums">
                        <span className="inline-flex items-center gap-2">
                          {formatDateTime(inv.created_at)}
                          <ChevronRight className="h-3.5 w-3.5 text-zinc-700 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-300" />
                        </span>
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center text-sm text-zinc-500">
                    No audit records yet. Start your first scan in{' '}
                    <button
                      onClick={() => onNavigate('upload')}
                      className="font-medium text-zinc-200 underline decoration-zinc-600 underline-offset-4 hover:text-white"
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
