// Synthesized sounds (Web Audio) — no audio files to load, works offline.
const MUTE_KEY = 'manito-muted'
let ctx: AudioContext | null = null
let master: GainNode | null = null
let muted = readMuted()
const listeners = new Set<(m: boolean) => void>()

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

function ensure(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  if (!ctx) {
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.55
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Call inside a user gesture (tap) so iOS lets audio play. */
export function unlockAudio() {
  ensure()
}

export function isMuted() {
  return muted
}

export function setMuted(m: boolean) {
  muted = m
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0')
  } catch {
    /* ignore */
  }
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.55, ctx.currentTime, 0.02)
  listeners.forEach((l) => l(m))
}

export function onMuteChange(fn: (m: boolean) => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function bell(freq: number, at: number, dur = 0.9, vol = 0.25) {
  const c = ensure()
  if (!c || !master || muted) return
  const t = c.currentTime + at
  const partials = [1, 2.01, 3.02, 4.2]
  partials.forEach((p, i) => {
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = 'sine'
    o.frequency.value = freq * p
    const v = vol / (i + 1.4)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(v, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur / (1 + i * 0.6))
    o.connect(g).connect(master!)
    o.start(t)
    o.stop(t + dur + 0.05)
  })
}

/** Short click used while the wheel passes each segment. */
export function tick(pitch = 1) {
  const c = ensure()
  if (!c || !master || muted) return
  const t = c.currentTime
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = 'triangle'
  o.frequency.setValueAtTime(1800 * pitch, t)
  o.frequency.exponentialRampToValueAtTime(600 * pitch, t + 0.04)
  g.gain.setValueAtTime(0.18, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + 0.06)
}

export function startChime() {
  ;[784, 988, 1175, 1568].forEach((f, i) => bell(f, i * 0.07, 0.6, 0.18))
}

/** Reveal fanfare + opening of "Jingle Bells" (public domain, 1857). */
export function revealFanfare() {
  ;[523, 659, 784, 1047].forEach((f, i) => bell(f, i * 0.09, 1.4, 0.22))
  bell(1047, 0.45, 2.2, 0.28)
  bell(1319, 0.45, 2.2, 0.2)
  const E = 659.25, G = 783.99, C = 523.25, D = 587.33, F = 698.46
  const beat = 0.22
  const melody: [number, number][] = [
    [E, 1], [E, 1], [E, 2],
    [E, 1], [E, 1], [E, 2],
    [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4],
    [F, 1], [F, 1], [F, 1.5], [F, 0.5], [F, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5],
    [G, 1], [G, 1], [F, 1], [D, 1], [C, 4],
  ]
  let at = 1.3
  for (const [f, b] of melody) {
    bell(f * 2, at, Math.max(0.5, b * beat * 2.2), 0.2)
    at += b * beat
  }
}
