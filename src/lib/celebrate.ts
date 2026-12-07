import confetti from 'canvas-confetti'

const GOLD = ['#fff6dc', '#F2D38B', '#F6C75D', '#e8b44a', '#FFFFFF']
const PARTY = [...GOLD, ...GOLD, '#A82D35']

/** Full-screen fireworks + gold confetti for ~4 seconds. */
export function celebrate(onBurst: (strength: number) => void = () => undefined) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    confetti({ particleCount: 80, spread: 90, origin: { y: 0.6 }, colors: GOLD, disableForReducedMotion: false })
    return () => undefined
  }
  const end = Date.now() + 4200
  confetti({ particleCount: 160, spread: 100, startVelocity: 55, origin: { y: 0.65 }, colors: GOLD, scalar: 1.1, zIndex: 60 })
  onBurst(1)
  const fireworks = setInterval(() => {
    if (Date.now() > end) return clearInterval(fireworks)
    onBurst(0.55 + Math.random() * 0.35)
    confetti({
      particleCount: 60,
      startVelocity: 32,
      spread: 360,
      ticks: 70,
      gravity: 0.9,
      origin: { x: Math.random() * 0.8 + 0.1, y: Math.random() * 0.35 + 0.05 },
      colors: PARTY,
      shapes: ['star', 'circle'],
      scalar: 0.95,
      zIndex: 60,
    })
  }, 380)
  let frame = 0
  const rain = () => {
    confetti({ particleCount: 3, angle: 60, spread: 55, origin: { x: 0, y: 0.7 }, colors: GOLD, zIndex: 60 })
    confetti({ particleCount: 3, angle: 120, spread: 55, origin: { x: 1, y: 0.7 }, colors: GOLD, zIndex: 60 })
    if (Date.now() < end) frame = requestAnimationFrame(rain)
  }
  frame = requestAnimationFrame(rain)
  return () => {
    clearInterval(fireworks)
    cancelAnimationFrame(frame)
    confetti.reset()
  }
}
