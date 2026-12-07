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

// ---------------------------------------------------------------- reveal sounds

let noiseBuf: AudioBuffer | null = null
function noise(c: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  return noiseBuf
}

/** One firework: launch "boom" + crackle tail. strength 0–1. */
export function fireworkPop(strength = 1) {
  const c = ensure()
  if (!c || !master || muted) return
  const t = c.currentTime + 0.01
  const pan = c.createStereoPanner ? c.createStereoPanner() : null
  const out: AudioNode = pan ?? master
  if (pan) {
    pan.pan.value = (Math.random() - 0.5) * 1.4
    pan.connect(master)
  }
  // boom: low-passed noise with a fast attack and a ~0.5s decay
  const boom = c.createBufferSource()
  boom.buffer = noise(c)
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(1800, t)
  lp.frequency.exponentialRampToValueAtTime(140, t + 0.5)
  const bg = c.createGain()
  bg.gain.setValueAtTime(0.0001, t)
  bg.gain.exponentialRampToValueAtTime(0.9 * strength, t + 0.006)
  bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.6)
  boom.connect(lp).connect(bg).connect(out)
  boom.start(t, Math.random())
  boom.stop(t + 0.65)
  // sub thump
  const o = c.createOscillator()
  const og = c.createGain()
  o.frequency.setValueAtTime(110, t)
  o.frequency.exponentialRampToValueAtTime(40, t + 0.3)
  og.gain.setValueAtTime(0.5 * strength, t)
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
  o.connect(og).connect(out)
  o.start(t)
  o.stop(t + 0.4)
  // crackle: many tiny high-passed clicks scattered after the boom
  const n = Math.round(18 + 22 * strength)
  for (let i = 0; i < n; i++) {
    const ct = t + 0.12 + Math.random() * 0.9
    const s = c.createBufferSource()
    s.buffer = noise(c)
    const hp = c.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2500 + Math.random() * 3000
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, ct)
    g.gain.exponentialRampToValueAtTime(0.12 + Math.random() * 0.12, ct + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, ct + 0.03)
    s.connect(hp).connect(g).connect(out)
    s.start(ct, Math.random() * 1.5)
    s.stop(ct + 0.04)
  }
}

/** Brass-like note: detuned saws through a swelling low-pass filter. */
function brass(freq: number, at: number, dur: number, vol = 0.16) {
  const c = ensure()
  if (!c || !master || muted) return
  const t = c.currentTime + at
  const f = c.createBiquadFilter()
  f.type = 'lowpass'
  f.Q.value = 1.2
  f.frequency.setValueAtTime(freq * 1.5, t)
  f.frequency.linearRampToValueAtTime(freq * 6, t + 0.06)
  f.frequency.exponentialRampToValueAtTime(freq * 3, t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.04)
  g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.05, dur - 0.12))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.15)
  f.connect(g).connect(master)
  for (const d of [-7, 0, 7]) {
    const o = c.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = freq
    o.detune.value = d
    o.connect(f)
    o.start(t)
    o.stop(t + dur + 0.2)
  }
}

/** Reveal fanfare: "ta-ta-ta-taaa" rising to a held major chord (no melody/carol). */
export function revealFanfare() {
  const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, G4 = 392, E4 = 329.63, C4 = 261.63
  const q = 0.13
  brass(G4, 0, q * 0.9)
  brass(G4, q, q * 0.9)
  brass(G4, q * 2, q * 0.9)
  brass(C5, q * 3, q * 2.6, 0.18)
  brass(E5, q * 5.8, q * 0.9)
  brass(G5, q * 6.8, q * 0.9)
  // held chord
  const h = q * 7.8
  ;[C4, E4, G4, C5, E5, G5, C6].forEach((f, i) => brass(f, h, 1.6, i > 4 ? 0.1 : 0.12))
}
