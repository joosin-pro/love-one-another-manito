import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { isMuted, onMuteChange, setMuted, unlockAudio } from '../lib/sound'

const BULB_COLORS = ['#F6C75D', '#A82D35', '#FFFFFF', '#3f9b6b', '#F2D38B', '#c23c45']

/** Garland of warm lights strung across the top of the screen. */
export function StringLights({ count = 14 }: { count?: number }) {
  const pts = Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1)
    return { x: 2 + t * 96, y: 18 + Math.sin(t * Math.PI * 3) * 9 + Math.sin(t * Math.PI) * 6 }
  })
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 h-16 w-full" aria-hidden>
      <path d={path} stroke="#2a3a2c" strokeWidth="0.5" fill="none" vectorEffect="non-scaling-stroke" />
      {pts.map((p, i) => (
        <g key={i}>
          <ellipse
            cx={p.x}
            cy={p.y + 2.6}
            rx="0.9"
            ry="2"
            fill={BULB_COLORS[i % BULB_COLORS.length]}
            className="twinkle"
            style={{ animationDelay: `${(i % 5) * 0.35}s`, filter: `drop-shadow(0 0 2px ${BULB_COLORS[i % BULB_COLORS.length]})` }}
          />
        </g>
      ))}
    </svg>
  )
}

/** Christmas tree illustration with twinkling bulbs, ribbon swags and presents. */
export function ChristmasTree({ className = '' }: { className?: string }) {
  const bulbs = [
    [100, 70], [86, 92], [114, 96], [74, 122], [100, 118], [128, 126], [64, 152], [92, 150], [120, 156], [142, 150],
    [56, 184], [82, 182], [110, 188], [138, 184], [152, 178], [70, 210], [100, 214], [130, 212],
  ]
  return (
    <svg viewBox="0 0 200 260" className={className} role="img" aria-label="크리스마스 트리">
      <defs>
        <linearGradient id="tg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1f6650" />
          <stop offset="1" stopColor="#10392F" />
        </linearGradient>
        <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#F2D38B" stopOpacity="0.9" />
          <stop offset="1" stopColor="#F2D38B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3cf" />
          <stop offset="0.5" stopColor="#F6C75D" />
          <stop offset="1" stopColor="#a8802c" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="246" rx="86" ry="9" fill="#000" opacity="0.35" />
      <circle cx="100" cy="38" r="34" fill="url(#glow)" className="twinkle" style={{ animationDuration: '3s' }} />
      <rect x="91" y="222" width="18" height="20" rx="2" fill="#5a3a1c" />
      <path d="M100 44 L148 120 L128 118 L162 176 L138 174 L176 228 L24 228 L62 174 L38 176 L72 118 L52 120 Z" fill="url(#tg)" />
      <path d="M100 44 L148 120 L128 118 L162 176 L138 174 L176 228 L100 228 Z" fill="#000" opacity="0.15" />
      <path d="M70 112 Q100 130 132 110" stroke="url(#gold)" strokeWidth="2.4" fill="none" opacity="0.9" />
      <path d="M52 168 Q100 196 150 164" stroke="url(#gold)" strokeWidth="2.4" fill="none" opacity="0.9" />
      <path d="M40 220 Q100 244 166 216" stroke="url(#gold)" strokeWidth="2.4" fill="none" opacity="0.9" />
      {bulbs.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={i % 3 === 0 ? 4.2 : 3.2}
          fill={BULB_COLORS[i % BULB_COLORS.length]}
          className="twinkle"
          style={{ animationDelay: `${(i * 0.27) % 1.8}s`, filter: `drop-shadow(0 0 4px ${BULB_COLORS[i % BULB_COLORS.length]})` }}
        />
      ))}
      <path
        d="M100 20 L105.9 33.1 L120 34.5 L109.4 44 L112.4 58 L100 50.8 L87.6 58 L90.6 44 L80 34.5 L94.1 33.1 Z"
        fill="url(#gold)"
        style={{ filter: 'drop-shadow(0 0 8px rgba(239,210,138,0.9))' }}
      />
      <g>
        <rect x="34" y="222" width="34" height="26" rx="3" fill="#A82D35" />
        <rect x="48" y="222" width="6" height="26" fill="url(#gold)" />
        <rect x="132" y="226" width="30" height="22" rx="3" fill="#FFFFFF" />
        <rect x="144" y="226" width="6" height="22" fill="#A82D35" />
        <rect x="112" y="232" width="20" height="16" rx="2" fill="#d9a940" />
        <rect x="120" y="232" width="4" height="16" fill="#10392F" />
      </g>
    </svg>
  )
}

/** Hanging ornament ball. */
export function Ornament({ color = '#A82D35', size = 34, className = '', delay = 0 }: { color?: string; size?: number; className?: string; delay?: number }) {
  return (
    <svg width={size} height={size * 2.2} viewBox="0 0 40 88" className={className} aria-hidden style={{ animation: `sway 5s ease-in-out ${delay}s infinite`, transformOrigin: 'top center' }}>
      <line x1="20" y1="0" x2="20" y2="44" stroke="#d9a940" strokeWidth="0.8" />
      <rect x="15" y="42" width="10" height="6" rx="1.5" fill="#F6C75D" />
      <circle cx="20" cy="66" r="18" fill={color} />
      <ellipse cx="13" cy="59" rx="5" ry="7" fill="#fff" opacity="0.28" transform="rotate(-25 13 59)" />
      <path d="M3 66 Q20 74 37 66" stroke="#F2D38B" strokeWidth="1.2" fill="none" opacity="0.7" />
    </svg>
  )
}

export function Sparkle({ className = '', delay = 0, size = 14 }: { className?: string; delay?: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" className={`sparkle ${className}`} style={{ animationDelay: `${delay}s` }} aria-hidden>
      <path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0Z" fill="#F2D38B" />
    </svg>
  )
}

export function MuteButton() {
  const [m, setM] = useState(isMuted())
  useEffect(() => {
    const off = onMuteChange(setM)
    return () => {
      off()
    }
  }, [])
  return (
    <button
      type="button"
      onClick={() => {
        unlockAudio()
        setMuted(!m)
      }}
      className="fixed right-4 top-4 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-gold-400/40 bg-pine-950/70 text-gold-200 backdrop-blur transition active:scale-95"
      aria-label={m ? '소리 켜기' : '소리 끄기'}
      title={m ? '소리 켜기' : '소리 끄기'}
    >
      {m ? (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 5 6 9H2v6h4l5 4V5Z" /><path d="m23 9-6 6M17 9l6 6" /></svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 5 6 9H2v6h4l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></svg>
      )}
    </button>
  )
}

/** Main event title: 2026 주일 3부 / LAST / 전체모임 — LAST is the largest, gold-foil, with a soft reveal. */
export function EventTitle({ compact = false }: { compact?: boolean }) {
  return (
    <div className="relative text-center">
      <motion.p
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className={`font-semibold tracking-[0.25em] text-cream/85 ${compact ? 'text-sm' : 'text-base sm:text-lg'}`}
      >
        2026 주일 3부
      </motion.p>
      <div className="relative mx-auto my-1 flex items-center justify-center gap-3 sm:gap-5">
        <div
          aria-hidden
          className="gold-breathe pointer-events-none absolute left-1/2 top-1/2 h-[70%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(246,199,93,0.35), transparent 70%)' }}
        />
        <motion.div initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7, duration: 0.8 }}>
          <Flourish className={compact ? 'w-10' : 'w-14 sm:w-20'} />
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, scale: 0.85, y: 12, filter: 'blur(8px)' }}
          animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1], delay: 0.15 }}
          className={`gold-text relative font-display font-black leading-none ${compact ? 'text-6xl' : 'text-[5.5rem] sm:text-[7.5rem]'}`}
          style={{ textShadow: '0 0 30px rgba(246,199,93,0.25)' }}
        >
          LAST
        </motion.h1>
        <motion.div initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7, duration: 0.8 }}>
          <Flourish className={compact ? 'w-10' : 'w-14 sm:w-20'} flip />
        </motion.div>
        <Sparkle className="absolute -top-1 left-[22%]" delay={0.3} />
        <Sparkle className="absolute bottom-1 right-[20%]" delay={1.2} size={10} />
      </div>
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.7 }}
        className={`font-bold tracking-[0.35em] text-cream ${compact ? 'text-lg' : 'text-2xl sm:text-3xl'}`}
      >
        전체모임
      </motion.p>
    </div>
  )
}

/** LOVE ONE ANOTHER / 서로 사랑하라 / JOHN 13:34 / subtitle — fades in. */
export function LoveOneAnother({ className = '', compact = false, delay = 1.1 }: { className?: string; compact?: boolean; delay?: number }) {
  return (
    <motion.div className={`text-center ${className}`} initial="h" animate="v" transition={{ staggerChildren: 0.22, delayChildren: delay }}>
      <motion.p
        variants={{ h: { opacity: 0, y: 10, letterSpacing: '0.05em' }, v: { opacity: 1, y: 0, letterSpacing: compact ? '0.14em' : '0.14em', transition: { duration: 1.2 } } }}
        className={`gold-text whitespace-nowrap font-serif font-bold ${compact ? 'text-[clamp(16px,4.8vw,22px)]' : 'text-[clamp(20px,6.1vw,38px)]'}`}
      >
        LOVE ONE ANOTHER
      </motion.p>
      {!compact && (
        <>
          <motion.p variants={{ h: { opacity: 0, y: 8 }, v: { opacity: 1, y: 0, transition: { duration: 0.8 } } }} className="mt-3 text-xl font-bold tracking-[0.3em] text-cream">
            서로 사랑하라
          </motion.p>
          <motion.p variants={{ h: { opacity: 0 }, v: { opacity: 1, transition: { duration: 0.8 } } }} className="mt-2 font-serif text-xs font-bold tracking-[0.4em] text-gold-300/85">
            JOHN 13:34
          </motion.p>
          <motion.div variants={{ h: { opacity: 0, scaleX: 0 }, v: { opacity: 1, scaleX: 1, transition: { duration: 0.8 } } }} className="mx-auto my-5 h-px w-24" style={{ background: 'linear-gradient(90deg, transparent, #F2D38B, transparent)' }} />
          <motion.p variants={{ h: { opacity: 0, y: 8 }, v: { opacity: 1, y: 0, transition: { duration: 0.8 } } }} className="text-[15px] text-cream/80">
            올해의 마지막 모임, 사랑을 나누는 특별한 시간
          </motion.p>
        </>
      )}
    </motion.div>
  )
}

function Flourish({ className = '', flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 80 24" className={className} style={{ transform: flip ? 'scaleX(-1)' : undefined }} aria-hidden>
      <defs>
        <linearGradient id="fl" x1="0" x2="1">
          <stop offset="0" stopColor="#F6C75D" stopOpacity="0" />
          <stop offset="1" stopColor="#F2D38B" />
        </linearGradient>
      </defs>
      <path d="M0 12 H58" stroke="url(#fl)" strokeWidth="1.2" />
      <path d="M40 12 C48 2 58 2 62 8 C64 12 60 15 57 13" stroke="#F6C75D" strokeWidth="1.2" fill="none" />
      <path d="M40 12 C48 22 58 22 62 16" stroke="#F6C75D" strokeWidth="1.2" fill="none" opacity="0.7" />
      <path d="M72 12 L76 8 L80 12 L76 16 Z" fill="#F2D38B" />
      <circle cx="67" cy="12" r="1.6" fill="#F2D38B" />
    </svg>
  )
}

export function DemoBadge() {
  return (
    <div className="pointer-events-none fixed bottom-3 left-3 z-40 rounded-full border border-berry-500/50 bg-berry-700/80 px-3 py-1 text-[11px] font-bold text-cream backdrop-blur">
      미리보기 모드 · 데이터는 이 기기에만 저장
    </div>
  )
}
