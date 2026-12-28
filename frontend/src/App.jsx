import { useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import {
  ChevronRight,
  Cpu,
  History,
  LayoutDashboard,
  Menu,
  Scale,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react'
import api from './api/client'
import { EASE_PREMIUM } from './components/ui'
import Dashboard from './pages/Dashboard'
import Upload from './pages/Upload'
import ReviewQueue from './pages/ReviewQueue'
import AuditLogs from './pages/AuditLogs'

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', desc: 'Executive KPIs & analytics', icon: LayoutDashboard },
  { id: 'upload', label: 'Upload & Audit', desc: '6-step hybrid pipeline', icon: UploadCloud },
  { id: 'review', label: 'Review Queue', desc: 'Split-screen HITL desk', icon: Scale },
  { id: 'logs', label: 'Audit Logs', desc: 'Immutable decision trail', icon: History },
]

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('')
  const [needsReviewCount, setNeedsReviewCount] = useState(0)
  const [health, setHealth] = useState(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const refreshMeta = async () => {
    try {
      const [healthRes, invRes] = await Promise.all([
        api.get('/api/health'),
        api
          .get('/api/invoices', { params: { status: 'NEEDS_REVIEW' } })
          .catch(() => ({ data: [] })),
      ])
      setHealth(healthRes.data)
      setNeedsReviewCount((invRes.data || []).length)
    } catch {
      setHealth({ status: 'offline' })
    }
  }

  useEffect(() => {
    refreshMeta()
  }, [])

  const openInvoiceInQueue = (invoiceId) => {
    setSelectedInvoiceId(invoiceId)
    setActiveTab('review')
    setMobileMenuOpen(false)
  }

  const navigate = (tabId) => {
    setActiveTab(tabId)
    setMobileMenuOpen(false)
  }

  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0]

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen bg-transparent text-slate-100">
        {/* Mobile Header */}
        <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-slate-800/70 bg-[#060911]/85 px-4 backdrop-blur-xl lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 via-sky-500 to-indigo-600 shadow-lg shadow-sky-500/25">
              <ShieldCheck className="h-4.5 w-4.5 text-white" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-white">AuditOps</span>
              <span className="ml-1.5 rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-sky-300">
                AI
              </span>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-300 transition hover:text-white"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </header>

        {/* Mobile backdrop */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-20 bg-black/60 backdrop-blur-sm lg:hidden"
            />
          )}
        </AnimatePresence>

        {/* Desktop & Mobile Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 flex w-[272px] shrink-0 flex-col border-r border-slate-800/70 bg-[#080d18]/92 backdrop-blur-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0 pt-14 lg:pt-0' : '-translate-x-full'
          }`}
        >
          {/* Brand Header */}
          <div className="hidden items-center justify-between border-b border-slate-800/60 px-5 py-5 lg:flex">
            <div className="flex items-center gap-3">
              <motion.div
                whileHover={{ scale: 1.05, rotate: -2 }}
                transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-sky-500 to-indigo-600 shadow-lg shadow-sky-500/30 ring-1 ring-white/20"
              >
                <ShieldCheck className="h-5 w-5 text-white" />
              </motion.div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[15px] font-bold tracking-tight text-white">AuditOps</span>
                  <span className="rounded-md border border-sky-400/25 bg-sky-500/12 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sky-300">
                    Pro
                  </span>
                </div>
                <div className="text-[11px] font-medium text-slate-400">
                  Compliance Intelligence
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Section */}
          <div className="px-5 pt-5 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
            Workspace
          </div>
          <nav className="flex-1 space-y-1 px-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`group relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="sidebar-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-xl border border-sky-400/25 bg-gradient-to-r from-sky-500/16 via-sky-500/8 to-indigo-500/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                    />
                  )}
                  {active && (
                    <motion.span
                      layoutId="sidebar-rail"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-y-2.5 -left-3 w-1 rounded-r-full bg-gradient-to-b from-sky-400 to-indigo-400 shadow-[0_0_12px_rgba(56,189,248,0.8)]"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-3">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                        active
                          ? 'border-sky-400/30 bg-sky-500/15 text-sky-300'
                          : 'border-slate-800/80 bg-slate-900/50 text-slate-500 group-hover:border-slate-700 group-hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold leading-tight">
                        {item.label}
                      </span>
                      <span className="block text-[10.5px] font-normal text-slate-500">
                        {item.desc}
                      </span>
                    </span>
                  </span>

                  {item.id === 'review' && needsReviewCount > 0 && (
                    <motion.span
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="relative z-10 rounded-full border border-amber-400/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200 tabular-nums shadow-[0_0_12px_rgba(245,158,11,0.2)]"
                    >
                      {needsReviewCount}
                    </motion.span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Engine Telemetry Card */}
          <div className="p-4">
            <div className="relative overflow-hidden rounded-2xl border border-slate-800/80 bg-gradient-to-b from-slate-900/75 to-[#060a13]/95 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                  <Cpu className="h-3.5 w-3.5 text-sky-400" />
                  Engine Telemetry
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    health?.status === 'ok'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      health?.status === 'ok'
                        ? 'live-dot bg-emerald-400'
                        : 'bg-rose-500'
                    }`}
                  />
                  {health?.status === 'ok' ? 'Live' : 'Offline'}
                </span>
              </div>

              <div className="space-y-2 text-[11px]">
                <div className="flex items-center justify-between rounded-lg bg-slate-950/55 px-2.5 py-1.5">
                  <span className="text-slate-500">Gemini</span>
                  <span className="max-w-[138px] truncate font-mono text-[10px] font-medium text-sky-300">
                    {health?.gemini_model || 'unconfigured'}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-950/55 px-2.5 py-1.5">
                  <span className="text-slate-500">Supabase</span>
                  <span
                    className={`text-[10.5px] font-semibold ${
                      health?.supabase_configured ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {health?.supabase_configured ? 'Connected' : 'Setup Needed'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Workspace Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Sleek Desktop Top Command Bar */}
          <header className="sticky top-0 z-20 hidden h-16 items-center justify-between border-b border-slate-800/60 bg-[#060911]/72 px-8 backdrop-blur-xl lg:flex">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium text-slate-500">AuditOps</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
              <span className="font-semibold text-white">{currentNav.label}</span>
              <span className="ml-2 rounded-full border border-slate-800 bg-slate-900/70 px-2.5 py-0.5 text-[10px] font-medium text-slate-400">
                {currentNav.desc}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/20 bg-sky-500/8 px-3 py-1 text-[11px] font-medium text-sky-300">
                <Sparkles className="h-3 w-3" />
                Hybrid AI + Rule Engine
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700/80 bg-gradient-to-br from-slate-800 to-slate-900 text-[11px] font-bold text-slate-200">
                FM
              </div>
            </div>
          </header>

          {/* Animated Page Canvas */}
          <main className="min-w-0 flex-1 px-4 pb-12 pt-20 sm:px-6 lg:px-8 lg:pt-7">
            <div className="mx-auto max-w-[1440px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 12, scale: 0.994 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.994 }}
                  transition={{ duration: 0.24, ease: EASE_PREMIUM }}
                >
                  {activeTab === 'dashboard' && (
                    <Dashboard
                      onNavigate={navigate}
                      onSelectInvoice={openInvoiceInQueue}
                    />
                  )}
                  {activeTab === 'upload' && (
                    <Upload
                      onAuditComplete={refreshMeta}
                      onOpenInvoice={openInvoiceInQueue}
                    />
                  )}
                  {activeTab === 'review' && (
                    <ReviewQueue
                      initialInvoiceId={selectedInvoiceId}
                      onQueueUpdated={refreshMeta}
                    />
                  )}
                  {activeTab === 'logs' && (
                    <AuditLogs onSelectInvoice={openInvoiceInQueue} />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </main>
        </div>
      </div>
    </MotionConfig>
  )
}
