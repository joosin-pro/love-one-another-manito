import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { EventTitle, LoveOneAnother, Ornament, StringLights } from '../components/Decor'
import HeroImage from '../components/HeroImage'
import { getBackend } from '../lib/api'
import type { PublicStats } from '../lib/types'

export default function Home() {
  const [stats, setStats] = useState<PublicStats | null>(null)
  const [err, setErr] = useState(false)

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const b = await getBackend()
        const s = await b.publicStats()
        if (alive) {
          setStats(s)
          setErr(false)
        }
      } catch {
        if (alive) setErr(true)
      }
    }
    load()
    const t = setInterval(load, 10000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [])

  const pct = stats && stats.total ? Math.round((stats.revealed / stats.total) * 100) : 0

  return (
    <div className="relative mx-auto flex min-h-[100svh] max-w-xl flex-col px-5 pb-10 pt-20">
      <StringLights />
      <div className="pointer-events-none absolute left-5 top-9">
        <Ornament color="#A82D35" size={20} delay={0.6} />
      </div>
      <div className="pointer-events-none absolute right-16 top-6">
        <Ornament color="#F6C75D" size={22} delay={1.2} />
      </div>

      {/* ①②③ 2026 주일 3부 / LAST / 전체모임 */}
      <EventTitle />

      {/* ④ main image */}
      <motion.div className="mt-8" initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 1, delay: 0.5 }}>
        <HeroImage />
      </motion.div>

      {/* ⑤–⑧ LOVE ONE ANOTHER / 서로 사랑하라 / JOHN 13:34 / subtitle */}
      <LoveOneAnother className="mt-10" />

      {/* ⑨ button */}
      <motion.div className="mt-8 flex justify-center" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.7 }}>
        <Link to="/draw" className="btn-gold w-full max-w-sm py-5 text-lg">
          <GiftIcon />
          마니또 참여하기
        </Link>
      </motion.div>

      <motion.section className="card mt-10 p-5" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.9 }}>
        <div className="grid grid-cols-3 divide-x divide-gold-300/20 text-center">
          <Stat label="추첨 참여 인원" value={stats?.total} />
          <Stat label="추첨 완료" value={stats?.revealed} />
          <Stat label="아직 추첨 전" value={stats?.remaining} accent />
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-pine-950/80">
          <motion.div className="h-full rounded-full" style={{ background: 'linear-gradient(90deg,#a8802c,#F6C75D,#F2D38B)' }} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1 }} />
        </div>
        <p className="mt-2 text-right text-xs text-cream/50">
          {err ? '현황을 불러오지 못했어요' : stats && !stats.assigned ? '마니또 배정 준비 중입니다' : `진행률 ${pct}%`}
        </p>
      </motion.section>

      <section className="card mt-4 p-5">
        <p className="eyebrow">How to join</p>
        <h2 className="mt-1 text-lg font-bold text-cream">참여 안내</h2>
        <ol className="mt-3 space-y-2.5 text-[15px] leading-relaxed text-cream/80">
          {[
            '관리자에게 받은 개인 확인코드(6자리)를 준비해 주세요.',
            '‘마니또 참여하기’를 누르고 이름과 확인코드를 입력해요.',
            '룰렛의 START를 누르면 나의 마니또가 공개돼요.',
            '결과는 나만 볼 수 있어요. 끝까지 비밀로 지켜주세요!',
          ].map((t, i) => (
            <li key={i} className="flex gap-3">
              <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-gold-300/15 font-serif text-xs font-bold text-gold-300">{i + 1}</span>
              <span>{t}</span>
            </li>
          ))}
        </ol>
      </section>

      <footer className="mt-8 text-center">
        <p className="font-serif text-sm tracking-[0.3em] text-gold-300/90">MERRY CHRISTMAS</p>
        <p className="mt-2 text-sm leading-relaxed text-cream/60">
          한 해 동안 함께해 주셔서 감사합니다.
          <br />
          따뜻한 마음을 나누는 성탄절 되세요.
        </p>
      </footer>
    </div>
  )
}

function Stat({ label, value, accent }: { label: string; value?: number; accent?: boolean }) {
  return (
    <div className="px-1">
      <p className={`font-serif text-3xl font-bold ${accent ? 'text-gold-400' : 'text-cream'}`}>{value ?? '–'}</p>
      <p className="mt-1 text-xs text-cream/55">{label}</p>
    </div>
  )
}

function GiftIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
    </svg>
  )
}
