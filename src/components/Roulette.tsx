import { animate, motion, useMotionValue, useMotionValueEvent } from 'framer-motion'
import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { tick } from '../lib/sound'

const SEG = 12
const SEG_ANGLE = 360 / SEG
const R = 150
const C = 170

// Decorative segments. Segment 0 is the golden "LOVE" slot the wheel always lands on —
// the actual manito comes from the server, the wheel only stages the moment.
const SEGMENTS: { fill: string; icon: 'gift' | 'star' | 'snow' | 'bell'; ink: string }[] = Array.from({ length: SEG }, (_, i) => {
  if (i === 0) return { fill: 'url(#segGold)', icon: 'gift', ink: '#7f1f27' }
  const fills = ['#164838', '#A82D35', '#FFFFFF']
  const inks = ['#F2D38B', '#FFFFFF', '#A82D35']
  const k = i % 3
  const icons = ['star', 'snow', 'bell', 'gift'] as const
  return { fill: fills[k], icon: icons[i % 4], ink: inks[k] }
})

function polar(angleDeg: number, radius: number) {
  const a = ((angleDeg - 90) * Math.PI) / 180
  return [C + radius * Math.cos(a), C + radius * Math.sin(a)]
}

function slice(i: number) {
  const start = i * SEG_ANGLE - SEG_ANGLE / 2
  const end = start + SEG_ANGLE
  const [x1, y1] = polar(start, R)
  const [x2, y2] = polar(end, R)
  return `M${C} ${C} L${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2} Z`
}

function Icon({ kind, color }: { kind: string; color: string }) {
  switch (kind) {
    case 'star':
      return <path d="M0 -11 L3.2 -3.6 L11 -3.2 L5 2 L7 10 L0 5.6 L-7 10 L-5 2 L-11 -3.2 L-3.2 -3.6Z" fill={color} />
    case 'snow':
      return (
        <g stroke={color} strokeWidth="2" strokeLinecap="round">
          {[0, 60, 120].map((r) => (
            <g key={r} transform={`rotate(${r})`}>
              <line x1="0" y1="-11" x2="0" y2="11" />
              <path d="M-3.5 -8 L0 -5 L3.5 -8 M-3.5 8 L0 5 L3.5 8" fill="none" />
            </g>
          ))}
        </g>
      )
    case 'bell':
      return (
        <g fill={color}>
          <path d="M-8 6 C-8 -2 -6 -9 0 -9 C6 -9 8 -2 8 6 L10 8 L-10 8Z" />
          <circle cx="0" cy="10.5" r="2.4" />
          <circle cx="0" cy="-10.5" r="1.8" />
        </g>
      )
    default:
      return (
        <g fill={color}>
          <rect x="-10" y="-4" width="20" height="14" rx="1.5" />
          <rect x="-11.5" y="-8" width="23" height="5" rx="1.5" />
          <rect x="-1.8" y="-8" width="3.6" height="18" fill="#fff" opacity="0.55" />
          <path d="M0 -8 C-4 -15 -10 -11 -4 -8.5Z M0 -8 C4 -15 10 -11 4 -8.5Z" />
        </g>
      )
  }
}

export type RouletteHandle = { spin: () => Promise<void> }

type Props = { onStartPress: () => void; disabled?: boolean; label?: string }

const Roulette = forwardRef<RouletteHandle, Props>(function Roulette({ onStartPress, disabled, label = 'START' }, ref) {
  const rotation = useMotionValue(0)
  const lastSeg = useRef(0)
  const [spinning, setSpinning] = useState(false)
  const [chase, setChase] = useState(0)

  useMotionValueEvent(rotation, 'change', (v) => {
    const seg = Math.floor((v + SEG_ANGLE / 2) / SEG_ANGLE)
    if (seg !== lastSeg.current) {
      lastSeg.current = seg
      tick(1 + (seg % 2) * 0.12)
      setChase((c) => c + 1)
    }
  })

  useImperativeHandle(ref, () => ({
    spin: async () => {
      setSpinning(true)
      const current = rotation.get()
      const base = Math.ceil(current / 360) * 360
      const jitter = (Math.random() - 0.5) * (SEG_ANGLE * 0.6)
      // Land with segment 0 under the pointer: total rotation ≡ -jitter (mod 360).
      const target = base + 360 * 8 - jitter
      const overshoot = target + SEG_ANGLE * 0.35
      await animate(rotation, overshoot, { duration: 5.6, ease: [0.1, 0.75, 0.12, 1] })
      await animate(rotation, target, { duration: 0.9, ease: [0.45, 0, 0.2, 1] })
      setSpinning(false)
    },
  }))

  const rimBulbs = 24
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[380px] select-none">
      {/* soft floor shadow for depth */}
      <div className="absolute inset-x-[8%] bottom-[-6%] h-[12%] rounded-[50%] bg-black/60 blur-xl" />
      <svg viewBox="0 0 340 340" className="absolute inset-0 h-full w-full" style={{ filter: 'drop-shadow(0 18px 28px rgba(0,0,0,0.55))' }}>
        <defs>
          <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff3cf" />
            <stop offset="0.35" stopColor="#F6C75D" />
            <stop offset="0.7" stopColor="#8a6a26" />
            <stop offset="1" stopColor="#F2D38B" />
          </linearGradient>
          <linearGradient id="segGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff3cf" />
            <stop offset="1" stopColor="#d9a940" />
          </linearGradient>
          <radialGradient id="shade" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0.6" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.35" />
          </radialGradient>
        </defs>
        <circle cx={C} cy={C} r={168} fill="url(#rim)" />
        <circle cx={C} cy={C} r={158} fill="#3a2a10" />
        {Array.from({ length: rimBulbs }, (_, i) => {
          const [x, y] = polar((i * 360) / rimBulbs, 163)
          const on = spinning ? (i + chase) % 3 === 0 : i % 2 === 0
          return <circle key={i} cx={x} cy={y} r={3.2} fill={on ? '#fff6dc' : '#a8802c'} style={{ filter: on ? 'drop-shadow(0 0 4px #F6C75D)' : undefined, transition: 'fill 120ms' }} />
        })}
      </svg>

      <motion.svg viewBox="0 0 340 340" className="absolute inset-0 h-full w-full" style={{ rotate: rotation }}>
        {SEGMENTS.map((s, i) => (
          <g key={i}>
            <path d={slice(i)} fill={s.fill} stroke="#F6C75D" strokeWidth="1.5" />
            <g transform={`rotate(${i * SEG_ANGLE} ${C} ${C}) translate(${C} ${C - 112})`}>
              <Icon kind={s.icon} color={s.ink} />
              {i === 0 && (
                <text y="26" textAnchor="middle" fontFamily="Cinzel, serif" fontWeight="900" fontSize="9.5" fill="#7f1f27" letterSpacing="1">
                  LOVE
                </text>
              )}
            </g>
          </g>
        ))}
        <circle cx={C} cy={C} r={R} fill="url(#shade)" />
        <circle cx={C} cy={C} r={R} fill="none" stroke="#F2D38B" strokeWidth="3" />
      </motion.svg>

      {/* pointer */}
      <svg viewBox="0 0 40 50" className="absolute left-1/2 top-[-3%] z-10 w-[11%] -translate-x-1/2" style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.6))' }} aria-hidden>
        <path d="M20 48 L4 12 A16 16 0 1 1 36 12 Z" fill="url(#ptr)" stroke="#7f1f27" strokeWidth="1.5" />
        <circle cx="20" cy="14" r="5" fill="#FFFFFF" />
        <defs>
          <linearGradient id="ptr" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c23c45" />
            <stop offset="1" stopColor="#7f1f27" />
          </linearGradient>
        </defs>
      </svg>

      {/* START hub */}
      <button
        type="button"
        onClick={onStartPress}
        disabled={disabled || spinning}
        className="absolute left-1/2 top-1/2 z-10 flex h-[27%] w-[27%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full font-serif text-base font-black tracking-wider text-berry-700 transition active:scale-95 disabled:cursor-default sm:text-lg"
        style={{
          background: 'radial-gradient(circle at 35% 30%, #fff6dc 0%, #F2D38B 35%, #d9a940 75%, #8a6a26 100%)',
          boxShadow: '0 0 0 4px #7f1f27, 0 0 0 7px #F6C75D, 0 10px 24px rgba(0,0,0,0.6), inset 0 -4px 8px rgba(120,80,20,0.5)',
        }}
        aria-label="룰렛 돌리기"
      >
        {spinning ? <span className="text-xs tracking-[0.2em]">· · ·</span> : label}
      </button>
    </div>
  )
})

export default Roulette
