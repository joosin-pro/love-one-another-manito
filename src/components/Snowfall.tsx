import { useEffect, useRef } from 'react'

type Flake = { x: number; y: number; r: number; vy: number; vx: number; phase: number; o: number; gold: boolean }

export default function Snowfall({ density = 1 }: { density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0
    let h = 0
    let flakes: Flake[] = []
    let raf = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const make = (randomY: boolean): Flake => ({
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -10,
      r: Math.random() * 2.4 + 0.6,
      vy: Math.random() * 0.6 + 0.35,
      vx: Math.random() * 0.4 - 0.2,
      phase: Math.random() * Math.PI * 2,
      o: Math.random() * 0.6 + 0.3,
      gold: Math.random() < 0.12,
    })

    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round(Math.min(160, (w * h) / 9000) * density)
      flakes = Array.from({ length: count }, () => make(true))
    }

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      for (const f of flakes) {
        f.phase += 0.01
        f.y += f.vy * (f.r * 0.6) * (f.gold ? 0.5 : 1)
        f.x += f.vx + Math.sin(f.phase) * 0.3
        if (f.y > h + 5 || f.x < -10 || f.x > w + 10) Object.assign(f, make(false))
        if (f.gold) {
          // warm gold bokeh that gently twinkles
          const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(f.phase * 3))
          const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 4)
          g.addColorStop(0, `rgba(246,199,93,${a})`)
          g.addColorStop(1, 'rgba(246,199,93,0)')
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.arc(f.x, f.y, f.r * 4, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.beginPath()
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(255,255,255,${f.o})`
          ctx.fill()
        }
      }
      raf = requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener('resize', resize)
    if (!reduce) raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [density])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0" />
}
