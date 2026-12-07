import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EventTitle, LoveOneAnother, Sparkle, StringLights } from '../components/Decor'
import Roulette, { type RouletteHandle } from '../components/Roulette'
import { getBackend } from '../lib/api'
import { celebrate } from '../lib/celebrate'
import { fireworkPop, preloadCheer, revealFanfare, unlockAudio } from '../lib/sound'
import { ApiError, type RevealResult } from '../lib/types'

type Step = 'verify' | 'ready' | 'result'
type Session = { name: string; code: string; displayName: string; assigned: boolean }

// Kept only for this tab so a refresh mid-draw comes back to the same screen.
// Cleared when the participant presses 완료.
const SS_KEY = 'manito-draw-session'
const readSession = (): Session | null => {
  try {
    const raw = sessionStorage.getItem(SS_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
const writeSession = (s: Session | null) => {
  try {
    if (s) sessionStorage.setItem(SS_KEY, JSON.stringify(s))
    else sessionStorage.removeItem(SS_KEY)
  } catch {
    /* ignore */
  }
}

const fade = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  exit: { opacity: 0, y: -12, transition: { duration: 0.3 } },
}

export default function Draw() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('verify')
  const [session, setSession] = useState<Session | null>(null)
  const [result, setResult] = useState<RevealResult | null>(null)
  const [restoring, setRestoring] = useState(true)

  // Restore after refresh: the server is the source of truth for revealed state.
  useEffect(() => {
    const s = readSession()
    if (!s) {
      setRestoring(false)
      return
    }
    ;(async () => {
      try {
        const b = await getBackend()
        const v = await b.verify(s.name, s.code)
        const next = { ...s, assigned: v.assigned }
        setSession(next)
        if (v.revealed) {
          setResult(await b.reveal(s.name, s.code))
          setStep('result')
        } else setStep('ready')
      } catch {
        writeSession(null)
      } finally {
        setRestoring(false)
      }
    })()
  }, [])

  const finish = () => {
    writeSession(null)
    setSession(null)
    setResult(null)
    navigate('/')
  }

  if (restoring) return <div className="min-h-[100svh]" />

  return (
    <div className="relative mx-auto flex min-h-[100svh] max-w-xl flex-col px-5 pb-10 pt-16">
      <StringLights count={10} />
      <div className="mb-4 flex items-center">
        <Link to="/" onClick={() => writeSession(null)} className="text-sm text-cream/60 transition hover:text-gold-200">
          ← 처음으로
        </Link>
      </div>
      <AnimatePresence mode="wait">
        {step === 'verify' && (
          <motion.div key="verify" {...fade}>
            <VerifyStep
              onVerified={(s, revealedResult) => {
                setSession(s)
                writeSession(s)
                if (revealedResult) {
                  setResult(revealedResult)
                  setStep('result')
                } else setStep('ready')
              }}
            />
          </motion.div>
        )}
        {step === 'ready' && session && (
          <motion.div key="ready" {...fade}>
            <ReadyStep
              session={session}
              onRevealed={(r) => {
                setResult(r)
                setStep('result')
              }}
            />
          </motion.div>
        )}
        {step === 'result' && result && (
          <motion.div key="result" {...fade}>
            <ResultStep result={result} onDone={finish} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function VerifyStep({ onVerified }: { onVerified: (s: Session, revealed: RevealResult | null) => void }) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!name.trim()) return setError('이름을 입력해 주세요.')
    if (!/^\d{6}$/.test(code.trim())) return setError('확인코드 6자리 숫자를 입력해 주세요.')
    setBusy(true)
    try {
      const b = await getBackend()
      const v = await b.verify(name.trim(), code.trim())
      const s: Session = { name: name.trim(), code: code.trim(), displayName: v.name, assigned: v.assigned }
      if (v.revealed) onVerified(s, await b.reveal(s.name, s.code))
      else onVerified(s, null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '확인 중 문제가 발생했습니다.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <EventTitle compact />
      <LoveOneAnother compact className="mt-4" delay={0.6} />
      <div className="card mt-7 p-6 sm:p-8">
        <p className="eyebrow text-center">Step 1 · 본인 확인</p>
        <h2 className="mt-3 text-center text-2xl font-bold leading-snug text-cream">
          당신의 마니또를
          <br />
          확인할 시간입니다!
        </h2>
        <form onSubmit={submit} className="mt-7 space-y-4" autoComplete="off">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-gold-200">이름</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="이름을 입력해 주세요." maxLength={30} autoComplete="off" />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-gold-200">개인 확인코드</span>
            <input
              className="input text-center font-serif text-2xl tracking-[0.5em] placeholder:font-sans placeholder:text-lg placeholder:tracking-normal"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="6자리 숫자"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
            />
            <span className="mt-2 block text-xs text-cream/50">관리자에게 받은 6자리 숫자 코드예요. 동명이인도 코드로 구분돼요.</span>
          </label>
          <AnimatePresence>
            {error && (
              <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="rounded-xl bg-berry-700/40 px-4 py-3 text-sm text-cream" role="alert">
                {error}
              </motion.p>
            )}
          </AnimatePresence>
          <button className="btn-gold mt-2 w-full" disabled={busy}>
            {busy ? '확인 중…' : '확인하기'}
          </button>
        </form>
      </div>
    </div>
  )
}

function ReadyStep({ session, onRevealed }: { session: Session; onRevealed: (r: RevealResult) => void }) {
  const wheel = useRef<RouletteHandle>(null)
  const [error, setError] = useState<string | null>(null)
  const [started, setStarted] = useState(false)

  const start = async () => {
    if (started) return
    unlockAudio()
    void preloadCheer()
    setError(null)
    setStarted(true)
    try {
      const b = await getBackend()
      // Result is already fixed on the server; the wheel only stages it.
      const [r] = await Promise.allSettled([b.reveal(session.name, session.code), wheel.current!.spin()])
      if (r.status === 'rejected') throw r.reason
      onRevealed(r.value)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '결과를 불러오지 못했습니다. 다시 시도해 주세요.')
      setStarted(false)
    }
  }

  if (!session.assigned) {
    return (
      <div className="card mt-10 p-8 text-center">
        <p className="eyebrow">Please wait</p>
        <h2 className="mt-3 text-xl font-bold text-cream">{session.displayName}님, 반가워요!</h2>
        <p className="mt-3 text-cream/70">아직 마니또 배정이 완료되지 않았어요. 관리자가 배정을 마치면 다시 확인해 주세요.</p>
        <Link to="/" className="btn-ghost mt-6">
          메인으로
        </Link>
      </div>
    )
  }

  return (
    <div className="text-center">
      <LoveOneAnother compact delay={0} />
      <p className="eyebrow mt-3">Step 2 · 추첨</p>
      <h2 className="mt-3 text-[26px] font-bold leading-snug text-cream sm:text-3xl">
        <span className="text-gold-200">{session.displayName}</span>님,
        <br />
        두근두근! 나의 마니또는 누구일까요?
      </h2>
      <p className="mt-2 text-sm text-cream/60">가운데 START 버튼을 눌러 룰렛을 돌려 주세요</p>
      <div className="relative mt-10 px-2">
        <Sparkle className="absolute -left-1 top-4" delay={0.4} size={18} />
        <Sparkle className="absolute -right-1 bottom-10" delay={1.4} size={14} />
        <Roulette ref={wheel} onStartPress={start} disabled={started} />
      </div>
      {error && (
        <p className="mx-auto mt-8 max-w-sm rounded-xl bg-berry-700/40 px-4 py-3 text-sm text-cream" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

function ResultStep({ result, onDone }: { result: RevealResult; onDone: () => void }) {
  const fresh = !result.alreadyRevealed
  const [phase, setPhase] = useState(fresh ? 0 : 2)
  const played = useRef(false)

  useEffect(() => {
    if (!fresh) return
    if (!played.current) {
      played.current = true
      void revealFanfare()
    }
    const stop = celebrate(fireworkPop)
    const t1 = setTimeout(() => setPhase(1), 700)
    const t2 = setTimeout(() => setPhase(2), 1700)
    return () => {
      stop()
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [fresh])

  const chars = Array.from(result.receiverName)

  return (
    <div className="flex min-h-[70svh] flex-col items-center justify-center text-center">
      {fresh ? (
        <motion.p initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 180, damping: 12 }} className="font-serif text-sm font-bold tracking-[0.4em] text-gold-300">
          LOVE ONE ANOTHER
        </motion.p>
      ) : (
        <p className="rounded-full border border-gold-400/30 px-4 py-1.5 text-xs text-gold-200">이미 확인한 결과예요 · 결과는 바뀌지 않아요</p>
      )}
      {!fresh && <p className="mt-4 font-serif text-sm font-bold tracking-[0.4em] text-gold-300">LOVE ONE ANOTHER</p>}
      <motion.h2 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: fresh ? 0.25 : 0 }} className="mt-3 text-3xl font-bold text-cream">
        축하합니다!
      </motion.h2>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: phase >= 1 ? 1 : 0 }} className="mt-6 text-lg text-cream/80">
        {result.giverName}님의 마니또는 바로...
      </motion.p>

      <div className="relative my-8 flex min-h-[120px] items-center justify-center px-4">
        <motion.div
          className="absolute inset-[-30px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(239,210,138,0.35), transparent 65%)' }}
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: phase >= 2 ? 1 : 0, scale: phase >= 2 ? 1 : 0.4 }}
          transition={{ duration: 0.9 }}
        />
        <Sparkle className="absolute -left-2 top-0" size={20} />
        <Sparkle className="absolute -right-3 bottom-2" size={16} delay={0.8} />
        <h3 className="relative flex flex-wrap justify-center font-black leading-none" aria-label={result.receiverName}>
          {chars.map((ch, i) => (
            <motion.span
              key={i}
              className="gold-text inline-block text-[64px] sm:text-[84px]"
              style={{ filter: 'drop-shadow(0 6px 20px rgba(226,184,90,0.55))' }}
              initial={{ opacity: 0, y: 40, scale: 0.3, rotate: -12 }}
              animate={phase >= 2 ? { opacity: 1, y: 0, scale: 1, rotate: 0 } : {}}
              transition={{ delay: i * 0.12, type: 'spring', stiffness: 260, damping: 14 }}
            >
              {ch === ' ' ? ' ' : ch}
            </motion.span>
          ))}
        </h3>
      </div>
      {result.receiverLabel && phase >= 2 && <p className="-mt-4 mb-4 text-sm text-gold-200/80">({result.receiverLabel})</p>}

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: phase >= 2 ? 1 : 0, y: phase >= 2 ? 0 : 14 }} transition={{ delay: fresh ? 0.6 + chars.length * 0.12 : 0 }} className="card w-full p-6">
        <p className="text-xl font-bold text-cream">쉿! 비밀을 지켜주세요! 🤫</p>
        <p className="mt-2 text-[15px] leading-relaxed text-cream/75">따뜻한 마음으로 특별한 사랑을
          <br />
          나눠주세요</p>
        <p className="mt-3 font-serif text-[11px] tracking-[0.35em] text-gold-300/70">JOHN 13:34</p>
        <button onClick={onDone} className="btn-gold mt-6 w-full">
          완료
        </button>
        <p className="mt-3 text-xs text-cream/45">완료를 누르면 화면이 닫혀 다른 사람이 볼 수 없어요.</p>
      </motion.div>
    </div>
  )
}
