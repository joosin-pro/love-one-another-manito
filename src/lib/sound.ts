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

// Crowd cheer & applause recording (Pixabay, dragon-studio — free to use).
const CHEER_URL = '/sounds/cheer.mp3'
let cheerBuf: AudioBuffer | null = null
let cheerLoading: Promise<void> | null = null

/** Fetch + decode the cheer once (call on the START tap so it is ready at reveal). */
export function preloadCheer() {
  const c = ensure()
  if (!c || cheerBuf || cheerLoading) return cheerLoading ?? Promise.resolve()
  cheerLoading = fetch(CHEER_URL)
    .then((r) => r.arrayBuffer())
    .then((ab) => c.decodeAudioData(ab))
    .then((b) => {
      cheerBuf = b
    })
    .catch(() => {
      cheerLoading = null
    })
  return cheerLoading
}

/** Reveal sound: crowd cheering, whistling and applause (respects the mute button). */
export async function revealFanfare() {
  const c = ensure()
  if (!c || !master) return
  await preloadCheer()
  if (!cheerBuf || muted) return
  const src = c.createBufferSource()
  src.buffer = cheerBuf
  const g = c.createGain()
  g.gain.value = 1.1
  src.connect(g).connect(master)
  src.start()
}
