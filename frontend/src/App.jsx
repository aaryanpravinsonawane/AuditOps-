import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  History,
  LayoutDashboard,
  Menu,
  Scale,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react'
import api from './api/client'
import Dashboard from './pages/Dashboard'
import Upload from './pages/Upload'
import ReviewQueue from './pages/ReviewQueue'
import AuditLogs from './pages/AuditLogs'

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'upload', label: 'Upload & Audit', icon: UploadCloud },
  { id: 'review', label: 'Review Queue', icon: Scale },
  { id: 'logs', label: 'Audit Logs', icon: History },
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
        api.get('/api/invoices', { params: { status: 'NEEDS_REVIEW' } }).catch(() => ({ data: [] })),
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

  return (
    <div className="flex min-h-screen bg-[#090d16] text-slate-100">
      {/* Mobile Header */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-slate-800/80 bg-[#090d16]/90 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-900/40">
            <ShieldCheck className="h-4.5 w-4.5 text-white" />
          </div>
          <span className="text-sm font-bold tracking-tight text-white">AuditOps</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="rounded-lg border border-slate-800 p-2 text-slate-300"
        >
          {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-slate-800/80 bg-[#0b101b]/95 backdrop-blur-xl transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0 pt-14 lg:pt-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="hidden items-center gap-3 border-b border-slate-800/70 px-5 py-5 lg:flex">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-900/40">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-white">AuditOps</div>
            <div className="text-[11px] font-medium text-sky-400">Hybrid AI Compliance</div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1.5 px-3 py-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`group relative flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-sky-500/12 text-white'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 transition ${
                      active ? 'text-sky-400' : 'text-slate-500 group-hover:text-slate-300'
                    }`}
                  />
                  {item.label}
                </span>
                {item.id === 'review' && needsReviewCount > 0 && (
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 tabular-nums">
                    {needsReviewCount}
                  </span>
                )}
                {active && (
                  <motion.span
                    layoutId="sidebar-active"
                    className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-sky-400"
                  />
                )}
              </button>
            )
          })}
        </nav>

        {/* System Status Footer */}
        <div className="border-t border-slate-800/70 p-4">
          <div className="panel-subtle space-y-2 p-3 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">API Engine</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                <span
                  className={`h-2 w-2 rounded-full ${
                    health?.status === 'ok' ? 'bg-emerald-400' : 'bg-rose-500'
                  }`}
                />
                {health?.status === 'ok' ? 'Online' : 'Offline'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Gemini</span>
              <span className="max-w-[130px] truncate font-mono text-[10px] text-sky-300">
                {health?.gemini_model || 'unconfigured'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Supabase</span>
              <span
                className={`font-medium ${
                  health?.supabase_configured ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {health?.supabase_configured ? 'Ready' : 'Keys needed'}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 px-4 pb-10 pt-20 sm:px-6 lg:px-8 lg:pt-8">
        <div className="mx-auto max-w-[1440px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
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
  )
}
