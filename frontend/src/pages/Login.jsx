import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Factory,
  HeartPulse,
  Loader2,
  Lock,
  Mail,
  Server,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react'
import api, { saveAuthSession } from '../api/client'
import { EASE_PREMIUM, SpotlightCard } from '../components/ui'

const INDUSTRY_ICONS = {
  'IT & Cloud': Server,
  Manufacturing: Factory,
  Healthcare: HeartPulse,
  'Logistics & Freight': Truck,
  'Retail & E-Commerce': ShoppingBag,
}

export default function Login({ onAuthSuccess }) {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [industries, setIndustries] = useState([])
  const [selectedIndustry, setSelectedIndustry] = useState('IT & Cloud')
  const [orgName, setOrgName] = useState('')
  const [email, setEmail] = useState('it@auditops.demo')
  const [password, setPassword] = useState('Demo@2026')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get('/api/auth/industries')
      .then(({ data }) => {
        if (Array.isArray(data) && data.length) {
          setIndustries(data)
        }
      })
      .catch(() => {
        // Fallback metadata if backend is warming up
        setIndustries([
          {
            key: 'IT & Cloud',
            label: 'IT & Cloud Services',
            compliance_focus: 'SaaS usage caps, Net-30 terms, banned express surcharges.',
            demo_email: 'it@auditops.demo',
            demo_org: 'Meridian Enterprise Systems',
          },
          {
            key: 'Manufacturing',
            label: 'Manufacturing & Heavy Eng.',
            compliance_focus: 'Raw material variance, demurrage bans, Net-45 terms.',
            demo_email: 'mfg@auditops.demo',
            demo_org: 'Bharat Steel & Precision Works',
          },
          {
            key: 'Healthcare',
            label: 'Healthcare & Pharma',
            compliance_focus: 'Cold-chain surcharge controls, medical GST rules.',
            demo_email: 'health@auditops.demo',
            demo_org: 'ApexCare Diagnostics India',
          },
        ])
      })
  }, [])

  const pickIndustry = (item) => {
    setSelectedIndustry(item.key)
    setError('')
    if (mode === 'login' && item.demo_email) {
      setEmail(item.demo_email)
      setPassword('Demo@2026')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register'
      const body =
        mode === 'login'
          ? { email: email.trim(), password }
          : { name: orgName.trim(), industry: selectedIndustry, email: email.trim(), password }

      const { data } = await api.post(endpoint, body)
      saveAuthSession(data.token, data.organization)
      onAuthSuccess(data.organization)
    } catch (err) {
      if (!err.response) {
        setError(
          'Cannot reach the backend API. If running on Vercel, set VITE_API_URL to your Render URL and redeploy (or start your local backend on :8000).',
        )
        return
      }
      const detail = err.response?.data?.detail || ''
      if (detail.includes('organizations') || detail.includes('PGRST205')) {
        setError(
          'Multi-tenant tables are not created yet. Run database/schema_v2_multitenant.sql in Supabase SQL Editor and retry.',
        )
      } else {
        setError(detail || 'Authentication failed. Check your credentials and try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const activePreset = industries.find((i) => i.key === selectedIndustry)

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
      <div className="grid w-full max-w-[1160px] gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left: Brand & Industry Portals */}
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, ease: EASE_PREMIUM }}
          className="hero-surface flex flex-col justify-between p-7 sm:p-9 lg:col-span-7"
        >
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-b from-zinc-800 to-zinc-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
                <ShieldCheck className="h-5 w-5 text-[#d4c29a]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-semibold tracking-tight text-white">AuditOps</span>
                  <span className="rounded border border-[#d4c29a]/30 bg-[#d4c29a]/10 px-1.5 py-[1px] font-mono text-[8.5px] font-semibold uppercase tracking-[0.1em] text-[#e4d5b2]">
                    Multi-Tenant
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500">Industry-Isolated Compliance Portals</p>
              </div>
            </div>

            <h1 className="mt-7 text-3xl font-semibold tracking-[-0.035em] text-white sm:text-[36px] sm:leading-[1.12]">
              Dedicated audit workspaces for every industry.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-400">
              Each company logs into its own isolated Purchase Order, GST invoice, Review Queue,
              and monthly audit cycle — powered by Gemini extraction and deterministic Python rules.
            </p>

            <div className="mt-7">
              <p className="mb-3 text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">
                Select Industry Portal (click to pre-fill demo account)
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {industries.map((item) => {
                  const Icon = INDUSTRY_ICONS[item.key] || Building2
                  const active = selectedIndustry === item.key
                  return (
                    <motion.button
                      key={item.key}
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => pickIndustry(item)}
                      className={`group rounded-xl border p-3.5 text-left transition ${
                        active
                          ? 'border-[#d4c29a]/50 bg-white/[0.06]'
                          : 'border-white/[0.07] bg-black/30 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-xs font-semibold text-white">
                          <Icon
                            className={`h-4 w-4 ${active ? 'text-[#d4c29a]' : 'text-zinc-400'}`}
                            strokeWidth={1.7}
                          />
                          {item.key}
                        </span>
                        {item.demo_email && (
                          <span className="rounded-full border border-emerald-400/25 bg-emerald-400/[0.08] px-1.5 py-[1px] font-mono text-[8.5px] font-semibold uppercase text-emerald-300">
                            Demo
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-zinc-500">
                        {item.compliance_focus}
                      </p>
                    </motion.button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-4 border-t border-white/[0.065] pt-5 text-[11px] text-zinc-500">
            <span className="inline-flex items-center gap-1.5 text-zinc-300">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Isolated per-industry data
            </span>
            <span className="inline-flex items-center gap-1.5 text-zinc-300">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Monthly audit cycles (`YYYY-MM`)
            </span>
            <span className="font-mono text-[10.5px] text-zinc-500">
              Demo pass: <span className="text-[#e4d5b2]">Demo@2026</span>
            </span>
          </div>
        </motion.div>

        {/* Right: Login / Register Form */}
        <motion.div
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, ease: EASE_PREMIUM }}
          className="lg:col-span-5"
        >
          <SpotlightCard className="flex h-full flex-col justify-center p-7 sm:p-8">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-black/55 p-1">
              {[
                { id: 'login', label: 'Sign In' },
                { id: 'register', label: 'Create Workspace' },
              ].map((tab) => {
                const active = mode === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setMode(tab.id)
                      setError('')
                    }}
                    className={`relative rounded-lg py-2 text-xs font-semibold transition ${
                      active ? 'text-zinc-950' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="auth-mode-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-lg bg-zinc-100"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                )
              })}
            </div>

            <div className="mt-6">
              <h2 className="text-xl font-semibold tracking-tight text-white">
                {mode === 'login' ? 'Sign in to your portal' : 'Register industry workspace'}
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                {mode === 'login'
                  ? activePreset?.demo_org
                    ? `Demo workspace: ${activePreset.demo_org} (${selectedIndustry})`
                    : 'Enter your organization credentials to continue.'
                  : 'Creates an isolated workspace with a starter industry PO.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <AnimatePresence initial={false}>
                {mode === 'register' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-4 overflow-hidden"
                  >
                    <div>
                      <label className="text-[11px] font-medium text-zinc-400">
                        Organization Name
                      </label>
                      <div className="relative mt-1.5">
                        <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                        <input
                          required
                          type="text"
                          value={orgName}
                          onChange={(e) => setOrgName(e.target.value)}
                          placeholder="e.g. Tata Precision Logistics Pvt Ltd"
                          className="w-full rounded-xl border border-white/[0.1] bg-[#070709] py-2.5 pl-10 pr-3.5 text-xs text-white outline-none transition focus:border-[#d4c29a]/60 focus:ring-2 focus:ring-[#d4c29a]/15"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-medium text-zinc-400">Industry</label>
                      <select
                        value={selectedIndustry}
                        onChange={(e) => setSelectedIndustry(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-white/[0.1] bg-[#070709] px-3.5 py-2.5 text-xs text-white outline-none transition focus:border-[#d4c29a]/60 focus:ring-2 focus:ring-[#d4c29a]/15"
                      >
                        {industries.map((item) => (
                          <option key={item.key} value={item.key}>
                            {item.label || item.key}
                          </option>
                        ))}
                      </select>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <label className="text-[11px] font-medium text-zinc-400">Work Email</label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="finance@company.in"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#070709] py-2.5 pl-10 pr-3.5 text-xs text-white outline-none transition focus:border-[#d4c29a]/60 focus:ring-2 focus:ring-[#d4c29a]/15"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-zinc-400">Password</label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#070709] py-2.5 pl-10 pr-3.5 text-xs text-white outline-none transition focus:border-[#d4c29a]/60 focus:ring-2 focus:ring-[#d4c29a]/15"
                  />
                </div>
              </div>

              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-start gap-2.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>{error}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button
                whileHover={{ scale: 1.008 }}
                whileTap={{ scale: 0.985 }}
                disabled={submitting}
                type="submit"
                className="btn-premium mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {mode === 'login' ? 'Signing in...' : 'Creating workspace...'}
                  </>
                ) : (
                  <>
                    {mode === 'login' ? 'Enter Workspace' : 'Create & Enter Workspace'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </motion.button>
            </form>
          </SpotlightCard>
        </motion.div>
      </div>
    </div>
  )
}
