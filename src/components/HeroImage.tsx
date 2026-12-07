import { useState } from 'react'
import { ChristmasTree, Sparkle } from './Decor'

// Main event image. Drop the provided photo at public/images/main-christmas.jpg.
// If the file is missing, an illustrated fallback keeps the layout intact.
export const HERO_SRC = '/images/main-christmas.jpg'

export default function HeroImage({ className = '' }: { className?: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className={`relative ${className}`}>
      {/* soft gold light around the frame */}
      <div
        aria-hidden
        className="gold-breathe pointer-events-none absolute -inset-5 rounded-[36px] blur-2xl"
        style={{ background: 'radial-gradient(ellipse at center, rgba(246,199,93,0.45), rgba(242,211,139,0.12) 55%, transparent 75%)' }}
      />
      <div
        className="relative aspect-video w-full overflow-hidden rounded-[24px]"
        style={{
          boxShadow: '0 0 0 1px rgba(242,211,139,0.55), 0 0 0 5px rgba(242,211,139,0.08), 0 24px 60px -18px rgba(0,0,0,0.75), 0 0 40px -6px rgba(246,199,93,0.45)',
        }}
      >
        {!failed ? (
          <img src={HERO_SRC} alt="크리스마스 모임 대표 이미지" className="h-full w-full object-cover" loading="eager" decoding="async" onError={() => setFailed(true)} />
        ) : (
          <FallbackScene />
        )}
        {/* inner vignette so the edges glow warmly without covering the image */}
        <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[24px]" style={{ boxShadow: 'inset 0 0 30px rgba(246,199,93,0.18)' }} />
      </div>
      <Sparkle className="absolute -left-2 -top-2" size={18} />
      <Sparkle className="absolute -bottom-2 -right-1" size={14} delay={1.3} />
    </div>
  )
}

function FallbackScene() {
  return (
    <div className="relative h-full w-full" style={{ background: 'radial-gradient(ellipse at 50% 30%, #1f6650, #10392F 60%, #082520)' }}>
      <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 20%, rgba(246,199,93,0.35), transparent 45%)' }} />
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          className="twinkle absolute rounded-full"
          style={{
            left: `${(i * 37) % 100}%`,
            top: `${(i * 53) % 60}%`,
            width: i % 3 ? 3 : 5,
            height: i % 3 ? 3 : 5,
            background: i % 4 ? '#F6C75D' : '#fff',
            boxShadow: '0 0 8px #F6C75D',
            animationDelay: `${(i % 7) * 0.3}s`,
          }}
        />
      ))}
      <ChristmasTree className="absolute bottom-0 left-1/2 h-[92%] -translate-x-1/2" />
    </div>
  )
}
