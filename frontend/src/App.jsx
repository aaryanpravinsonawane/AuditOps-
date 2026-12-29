import { useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import {
  Calendar,
  ChevronRight,
  Cpu,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react'
import api, { clearAuthSession, formatMonthLabel, getAuthSession } from './api/client'
import { EASE_PREMIUM } from './components/ui'
import Login from './pages/Login'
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
  const [organization, setOrganization] = useState(() => getAuthSession()?.organization || null)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('')
  const [selectedMonth, setSelectedMonth] = useState('ALL')
  const [availableMonths, setAvailableMonths] = useState([])
  const [needsReviewCount, setNeedsReviewCount] = useState(0)
  const [health, setHealth] = useState(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleLogout = () => {
    clearAuthSession()
    setOrganization(null)
    setSelectedInvoiceId('')
    setSelectedMonth('ALL')
    setAvailableMonths([])
    setNeedsReviewCount(0)
    setActiveTab('dashboard')
  }

  const refreshMeta = async () => {
    try {
      const healthRes = await api.get('/api/health')
      setHealth(healthRes.data)
    } catch {
      setHealth({ status: 'offline' })
    }

    if (!organization) return
    try {
      const params = selectedMonth !== 'ALL' ? { status: 'NEEDS_REVIEW', month: selectedMonth } : { status: 'NEEDS_REVIEW' }
      const [invRes, sumRes] = await Promise.all([
        api.get('/api/invoices', { params }),
        api.get('/api/analytics/summary'),
      ])
      setNeedsReviewCount((invRes.data || []).length)
      if (Array.isArray(sumRes.data?.available_months)) {
        setAvailableMonths(sumRes.data.available_months)
      }
    } catch (err) {
      if (err.response?.status === 401) {
        handleLogout()
      }
    }
  }

  useEffect(() => {
    refreshMeta()
  }, [organization?.id, selectedMonth])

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

  if (!organization) {
    return (
      <MotionConfig reducedMotion="user">
        <Login
          onAuthSuccess={(org) => {
            setOrganization(org)
            setActiveTab('dashboard')
            setSelectedMonth('ALL')
          }}
        />
      </MotionConfig>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen bg-transparent text-zinc-100">
        {/* Mobile Header */}
        <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-white/[0.07] bg-[#050507]/85 px-4 backdrop-blur-xl lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-zinc-900 text-zinc-100">
              <ShieldCheck className="h-4 w-4 text-[#d4c29a]" />
            </div>
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold text-white">AuditOps</span>
              <span className="block truncate text-[10px] text-[#d4c29a]">{organization.industry}</span>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg border border-white/10 bg-zinc-900/70 p-2 text-zinc-300"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </header>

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

        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 flex w-[264px] shrink-0 flex-col border-r border-white/[0.065] bg-[#070709]/95 backdrop-blur-2xl transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0 pt-14 lg:pt-0' : '-translate-x-full'
          }`}
        >
          {/* Brand + Active Organization */}
          <div className="border-b border-white/[0.06] px-5 py-5">
            <div className="hidden items-center gap-3 lg:flex">
              <motion.div
                whileHover={{ scale: 1.04 }}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-b from-zinc-800 to-zinc-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]"
              >
                <ShieldCheck className="h-4.5 w-4.5 text-[#d4c29a]" />
              </motion.div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[14.5px] font-semibold tracking-tight text-white">
                    AuditOps
                  </span>
                  <span className="rounded border border-[#d4c29a]/30 bg-[#d4c29a]/10 px-1.5 py-[1px] font-mono text-[8.5px] font-semibold uppercase tracking-[0.08em] text-[#e4d5b2]">
                    {organization.industry}
                  </span>
                </div>
                <div className="truncate text-[11px] text-zinc-400">{organization.name}</div>
              </div>
            </div>
          </div>

          <div className="px-5 pt-5 pb-2 text-[9.5px] font-medium uppercase tracking-[0.14em] text-zinc-500">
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
                      className="absolute inset-0 rounded-xl border border-white/[0.09] bg-white/[0.06]"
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
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${active ? 'text-[#d4c29a]' : 'text-zinc-500 group-hover:text-zinc-200'}`}>
                      <Icon className="h-[17px] w-[17px]" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium leading-tight">{item.label}</span>
                      <span className="block text-[10.5px] text-zinc-500">{item.desc}</span>
                    </span>
                  </span>

                  {item.id === 'review' && needsReviewCount > 0 && (
                    <span className="relative z-10 rounded-full border border-amber-400/30 bg-amber-400/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300 tabular-nums">
                      {needsReviewCount}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Engine Status + Switch Industry */}
          <div className="space-y-2.5 p-4">
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
              <div className="mb-2 flex items-center justify-between">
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
                      health?.status === 'ok' ? 'live-dot bg-emerald-400' : 'bg-rose-500'
                    }`}
                  />
                  {health?.status === 'ok' ? 'Online' : 'Offline'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-white/[0.045] bg-black/35 px-2.5 py-1.5 text-[10px]">
                <span className="text-zinc-500">Model</span>
                <span className="truncate font-mono text-zinc-200">{health?.gemini_model || '—'}</span>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.09] bg-white/[0.025] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:bg-white/[0.06] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Switch Industry / Sign Out
            </button>
          </div>
        </aside>

        {/* Main Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 hidden h-14 items-center justify-between border-b border-white/[0.06] bg-[#050507]/78 px-8 backdrop-blur-xl lg:flex">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-zinc-500">{organization.name}</span>
              <ChevronRight className="h-3.5 w-3.5 text-zinc-700" />
              <span className="font-medium text-zinc-100">{currentNav.label}</span>
            </div>

            <div className="flex items-center gap-3">
              {/* Global Monthly Audit Switcher */}
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-black/45 px-3 py-1.5 text-xs">
                <Calendar className="h-3.5 w-3.5 text-[#d4c29a]" />
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="bg-transparent text-xs font-medium text-zinc-100 outline-none"
                >
                  <option value="ALL" className="bg-[#0b0b0e]">All Months</option>
                  {availableMonths.map((ym) => (
                    <option key={ym} value={ym} className="bg-[#0b0b0e]">
                      {formatMonthLabel(ym)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#d4c29a]/20 bg-[#d4c29a]/[0.06] px-3 py-1 text-[10.5px] font-medium text-[#e4d5b2]">
                <Sparkles className="h-3 w-3 text-[#d4c29a]" />
                {organization.industry}
              </div>
            </div>
          </header>

          <main className="min-w-0 flex-1 px-4 pb-12 pt-20 sm:px-6 lg:px-8 lg:pt-6">
            <div className="mx-auto max-w-[1400px]">
              {/* Mobile Month Picker */}
              <div className="mb-4 flex items-center justify-between gap-2 lg:hidden">
                <div className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-black/45 px-3 py-1.5 text-xs">
                  <Calendar className="h-3.5 w-3.5 text-[#d4c29a]" />
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="bg-transparent text-xs font-medium text-zinc-100 outline-none"
                  >
                    <option value="ALL" className="bg-[#0b0b0e]">All Months</option>
                    {availableMonths.map((ym) => (
                      <option key={ym} value={ym} className="bg-[#0b0b0e]">
                        {formatMonthLabel(ym)}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] px-3 py-1.5 text-xs text-zinc-300"
                >
                  <LogOut className="h-3.5 w-3.5" /> Exit
                </button>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={`${organization.id}-${activeTab}`}
                  initial={{ opacity: 0, y: 10, scale: 0.996 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.996 }}
                  transition={{ duration: 0.24, ease: EASE_PREMIUM }}
                >
                  {activeTab === 'dashboard' && (
                    <Dashboard
                      organization={organization}
                      selectedMonth={selectedMonth}
                      onSelectMonth={setSelectedMonth}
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
                      selectedMonth={selectedMonth}
                      initialInvoiceId={selectedInvoiceId}
                      onQueueUpdated={refreshMeta}
                    />
                  )}
                  {activeTab === 'logs' && (
                    <AuditLogs
                      selectedMonth={selectedMonth}
                      onSelectInvoice={openInvoiceInQueue}
                    />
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
