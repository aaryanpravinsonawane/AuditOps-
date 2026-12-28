import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'

export const EASE_PREMIUM = [0.22, 1, 0.36, 1]

export const STAGGER_CONTAINER = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.04,
    },
  },
}

export const STAGGER_ITEM = {
  hidden: { opacity: 0, y: 14, scale: 0.99 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.38, ease: EASE_PREMIUM },
  },
}

export function SpotlightCard({
  children,
  className = '',
  spotColor = 'rgba(56, 189, 248, 0.12)',
  ...props
}) {
  const ref = useRef(null)

  const handleMove = (e) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`)
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`)
  }

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      style={{ '--spot-color': spotColor }}
      className={`panel spotlight-card ${className}`}
      {...props}
    >
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  )
}

export function AnimatedNumber({ value = 0, duration = 700, format = (v) => String(Math.round(v)) }) {
  const [display, setDisplay] = useState(0)
  const prevRef = useRef(0)

  useEffect(() => {
    const target = Number(value) || 0
    const startVal = prevRef.current
    const startTime = performance.now()
    let rafId

    const tick = (now) => {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / duration, 1)
      // easeOutExpo
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress)
      const current = startVal + (target - startVal) * eased
      setDisplay(current)
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      } else {
        prevRef.current = target
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [value, duration])

  return <span className="tabular-nums">{format(display)}</span>
}

export function RiskGauge({ score = 0, size = 68, strokeWidth = 6, showLabel = false }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (clamped / 100) * circumference

  const color =
    clamped >= 60 ? '#f43f5e' : clamped >= 25 ? '#f59e0b' : '#10b981'
  const glow =
    clamped >= 60
      ? 'rgba(244,63,94,0.35)'
      : clamped >= 25
        ? 'rgba(245,158,11,0.35)'
        : 'rgba(16,185,129,0.35)'

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(148,163,184,0.14)"
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.9, ease: EASE_PREMIUM }}
            style={{ filter: `drop-shadow(0 0 6px ${glow})` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-mono font-bold tabular-nums leading-none"
            style={{ fontSize: size >= 72 ? 19 : size >= 56 ? 15 : 12, color }}
          >
            {clamped}
          </span>
          {size >= 64 && (
            <span className="mt-0.5 text-[8px] font-medium uppercase tracking-wider text-slate-500">
              /100
            </span>
          )}
        </div>
      </div>
      {showLabel && (
        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
          Risk Score
        </span>
      )}
    </div>
  )
}

const STATUS_META = {
  AUTO_APPROVED_READY: {
    label: 'Auto-Ready',
    cls: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-300',
    dot: 'bg-emerald-400',
  },
  APPROVED: {
    label: 'Approved',
    cls: 'border-sky-500/30 bg-sky-500/12 text-sky-300',
    dot: 'bg-sky-400',
  },
  NEEDS_REVIEW: {
    label: 'Needs Review',
    cls: 'border-amber-500/30 bg-amber-500/12 text-amber-300',
    dot: 'bg-amber-400',
  },
  REJECTED: {
    label: 'Rejected',
    cls: 'border-rose-500/30 bg-rose-500/12 text-rose-300',
    dot: 'bg-rose-400',
  },
  PENDING: {
    label: 'Pending',
    cls: 'border-slate-600/40 bg-slate-500/12 text-slate-300',
    dot: 'bg-slate-400',
  },
}

export function StatusPill({ status }) {
  const meta = STATUS_META[status] || STATUS_META.PENDING
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${meta.cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}

export const SEVERITY_META = {
  CRITICAL: {
    card: 'border-rose-500/25 bg-rose-500/[0.07]',
    rail: 'bg-rose-500',
    badge: 'border-rose-500/40 bg-rose-500/18 text-rose-200',
  },
  HIGH: {
    card: 'border-orange-500/25 bg-orange-500/[0.07]',
    rail: 'bg-orange-500',
    badge: 'border-orange-500/40 bg-orange-500/18 text-orange-200',
  },
  MEDIUM: {
    card: 'border-amber-500/25 bg-amber-500/[0.07]',
    rail: 'bg-amber-500',
    badge: 'border-amber-500/40 bg-amber-500/18 text-amber-200',
  },
  LOW: {
    card: 'border-sky-500/25 bg-sky-500/[0.07]',
    rail: 'bg-sky-500',
    badge: 'border-sky-500/40 bg-sky-500/18 text-sky-200',
  },
}

export function SeverityPill({ severity }) {
  const meta = SEVERITY_META[severity] || SEVERITY_META.LOW
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-[0.06em] ${meta.badge}`}
    >
      {severity}
    </span>
  )
}
