import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'

export const EASE_PREMIUM = [0.16, 1, 0.3, 1]

export const STAGGER_CONTAINER = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.03,
    },
  },
}

export const STAGGER_ITEM = {
  hidden: { opacity: 0, y: 12, scale: 0.992 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.42, ease: EASE_PREMIUM },
  },
}

export function SpotlightCard({
  children,
  className = '',
  spotColor = 'rgba(255, 255, 255, 0.065)',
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

export function AnimatedNumber({ value = 0, duration = 750, format = (v) => String(Math.round(v)) }) {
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

export function RiskGauge({ score = 0, size = 68, strokeWidth = 5.5, showLabel = false }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (clamped / 100) * circumference

  const color =
    clamped >= 60 ? '#fb7185' : clamped >= 25 ? '#fbbf24' : '#34d399'
  const glow =
    clamped >= 60
      ? 'rgba(251,113,133,0.28)'
      : clamped >= 25
        ? 'rgba(251,191,36,0.26)'
        : 'rgba(52,211,153,0.26)'

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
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
            transition={{ duration: 0.95, ease: EASE_PREMIUM }}
            style={{ filter: `drop-shadow(0 0 6px ${glow})` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-mono font-semibold tabular-nums leading-none"
            style={{ fontSize: size >= 72 ? 19 : size >= 56 ? 15 : 12, color }}
          >
            {clamped}
          </span>
          {size >= 64 && (
            <span className="mt-0.5 text-[8px] font-medium uppercase tracking-[0.12em] text-zinc-500">
              /100
            </span>
          )}
        </div>
      </div>
      {showLabel && (
        <span className="text-[9.5px] font-medium uppercase tracking-[0.12em] text-zinc-500">
          Risk Score
        </span>
      )}
    </div>
  )
}

const STATUS_META = {
  AUTO_APPROVED_READY: {
    label: 'Auto-Ready',
    cls: 'border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-300',
    dot: 'bg-emerald-400',
  },
  APPROVED: {
    label: 'Approved',
    cls: 'border-zinc-400/25 bg-white/[0.06] text-zinc-100',
    dot: 'bg-zinc-200',
  },
  NEEDS_REVIEW: {
    label: 'Needs Review',
    cls: 'border-amber-400/25 bg-amber-400/[0.08] text-amber-300',
    dot: 'bg-amber-400',
  },
  REJECTED: {
    label: 'Rejected',
    cls: 'border-rose-400/25 bg-rose-400/[0.08] text-rose-300',
    dot: 'bg-rose-400',
  },
  PENDING: {
    label: 'Pending',
    cls: 'border-zinc-700 bg-zinc-800/60 text-zinc-300',
    dot: 'bg-zinc-400',
  },
}

export function StatusPill({ status }) {
  const meta = STATUS_META[status] || STATUS_META.PENDING
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap ${meta.cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}

export const SEVERITY_META = {
  CRITICAL: {
    card: 'border-rose-500/20 bg-rose-500/[0.055]',
    rail: 'bg-rose-400',
    badge: 'border-rose-400/30 bg-rose-500/15 text-rose-200',
  },
  HIGH: {
    card: 'border-orange-500/20 bg-orange-500/[0.055]',
    rail: 'bg-orange-400',
    badge: 'border-orange-400/30 bg-orange-500/15 text-orange-200',
  },
  MEDIUM: {
    card: 'border-amber-500/20 bg-amber-500/[0.055]',
    rail: 'bg-amber-400',
    badge: 'border-amber-400/30 bg-amber-500/15 text-amber-200',
  },
  LOW: {
    card: 'border-[#d4c29a]/25 bg-[#d4c29a]/[0.06]',
    rail: 'bg-[#d4c29a]',
    badge: 'border-[#d4c29a]/35 bg-[#d4c29a]/12 text-[#e6d7b7]',
  },
}

export function SeverityPill({ severity }) {
  const meta = SEVERITY_META[severity] || SEVERITY_META.LOW
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold tracking-[0.06em] ${meta.badge}`}
    >
      {severity}
    </span>
  )
}
