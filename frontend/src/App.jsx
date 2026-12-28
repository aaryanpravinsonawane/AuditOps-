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
  { id: 'dashboard', label: 'Dashboard', desc: 'Overview & KPIs', icon: LayoutDashboard },
  { id: 'upload', label: 'Upload & Audit', desc: '6-step hybrid pipeline', icon: UploadCloud },
  { id: 'review', label: 'Review Queue', desc: 'Split-screen HITL desk', icon: Scale },
  { id: 'logs', label: 'Audit Logs', desc: 'Immutable ledger', icon: History },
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
      <div className="flex min-h-screen bg-transparent text-zinc-100">
        {/* Mobile Header */}
        <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-white/[0.07] bg-[#050507]/85 px-4 backdrop-blur-xl lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-zinc-900 text-zinc-100 shadow-inner">
              <ShieldCheck className="h-4 w-4 text-[#d4c29a]" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-white">AuditOps</span>
          </div>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg border border-white/10 bg-zinc-900/70 p-2 text-zinc-300 transition hover:text-white"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </header>

        {/* Mobile Backdrop */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-20 bg-black/70 backdrop-blur-sm lg:hidden"
            />
          )}
        </AnimatePresence>

        {/* Obsidian Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 flex w-[264px] shrink-0 flex-col border-r border-white/[0.065] bg-[#070709]/95 backdrop-blur-2xl transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0 pt-14 lg:pt-0' : '-translate-x-full'
          }`}
        >
          {/* Monochrome Luxury Brand */}
          <div className="hidden items-center gap-3 border-b border-white/[0.06] px-5 py-5 lg:flex">
            <motion.div
              whileHover={{ scale: 1.04 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-b from-zinc-800 to-zinc-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_8px_20px_-8px_rgba(0,0,0,0.9)]"
            >
              <ShieldCheck className="h-4.5 w-4.5 text-[#d4c29a]" />
            </motion.div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[14.5px] font-semibold tracking-tight text-white">
                  AuditOps
                </span>
                <span className="rounded border border-[#d4c29a]/30 bg-[#d4c29a]/10 px-1.5 py-[1px] font-mono text-[8.5px] font-semibold uppercase tracking-[0.1em] text-[#e4d5b2]">
                  Enterprise
                </span>
              </div>
              <div className="text-[11px] text-zinc-500">Compliance Intelligence</div>
            </div>
          </div>

          {/* Navigation */}
          <div className="px-5 pt-6 pb-2 text-[9.5px] font-medium uppercase tracking-[0.14em] text-zinc-500">
            Workspace
          </div>
          <nav className="flex-1 space-y-0.5 px-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`group relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors ${
                    active ? 'text-white' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="sidebar-pill"
                      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                      className="absolute inset-0 rounded-xl border border-white/[0.09] bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                    />
                  )}
                  {active && (
                    <motion.span
                      layoutId="sidebar-rail"
                      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                      className="absolute inset-y-2.5 -left-3 w-[2px] rounded-r-full bg-[#d4c29a]"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-3">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                        active
                          ? 'text-[#d4c29a]'
                          : 'text-zinc-500 group-hover:text-zinc-200'
                      }`}
                    >
                      <Icon className="h-[17px] w-[17px]" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium leading-tight">
                        {item.label}
                      </span>
                      <span className="block text-[10.5px] text-zinc-500">
                        {item.desc}
                      </span>
                    </span>
                  </span>

                  {item.id === 'review' && needsReviewCount > 0 && (
                    <motion.span
                      initial={{ scale: 0.75, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="relative z-10 rounded-full border border-amber-400/30 bg-amber-400/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300 tabular-nums"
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
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[9.5px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                  <Cpu className="h-3 w-3 text-[#d4c29a]" />
                  Engine Status
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 text-[10px] font-medium ${
                    health?.status === 'ok' ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      health?.status === 'ok'
                        ? 'live-dot bg-emerald-400'
                        : 'bg-rose-500'
                    }`}
                  />
                  {health?.status === 'ok' ? 'Online' : 'Offline'}
                </span>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between rounded-lg border border-white/[0.045] bg-black/35 px-2.5 py-1.5">
                  <span className="text-zinc-500">Model</span>
                  <span className="max-w-[132px] truncate font-mono text-[10px] text-zinc-200">
                    {health?.gemini_model || 'unconfigured'}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-white/[0.045] bg-black/35 px-2.5 py-1.5">
                  <span className="text-zinc-500">Ledger</span>
                  <span
                    className={`text-[10.5px] font-medium ${
                      health?.supabase_configured ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {health?.supabase_configured ? 'Connected' : 'Setup Needed'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Whisper-thin Top Bar */}
          <header className="sticky top-0 z-20 hidden h-14 items-center justify-between border-b border-white/[0.06] bg-[#050507]/75 px-8 backdrop-blur-xl lg:flex">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-zinc-500">AuditOps</span>
              <ChevronRight className="h-3.5 w-3.5 text-zinc-700" />
              <span className="font-medium text-zinc-100">{currentNav.label}</span>
              <span className="ml-2 hidden text-[11px] text-zinc-600 xl:inline">
                / {currentNav.desc}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#d4c29a]/20 bg-[#d4c29a]/[0.06] px-3 py-1 text-[10.5px] font-medium text-[#e4d5b2]">
                <Sparkles className="h-3 w-3 text-[#d4c29a]" />
                Hybrid AI · Rule Engine
              </div>
              <div className="flex h-7 w-7 items-center justify-center rounded-full border border-white/12 bg-zinc-900 font-mono text-[10px] font-semibold text-zinc-200">
                FM
              </div>
            </div>
          </header>

          {/* Animated Canvas */}
          <main className="min-w-0 flex-1 px-4 pb-12 pt-20 sm:px-6 lg:px-8 lg:pt-6">
            <div className="mx-auto max-w-[1400px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10, scale: 0.996 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.996 }}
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
