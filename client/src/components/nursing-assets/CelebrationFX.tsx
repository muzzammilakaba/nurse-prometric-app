import { useId, type CSSProperties } from 'react'

export function CelebrationFX({ trigger = 0, xp = 10 }: { trigger?: number; xp?: number }) {
  if (!trigger) return null

  return (
    <div key={trigger} className="celebration-fx" aria-hidden="true">
      {Array.from({ length: 14 }, (_, index) => (
        <span key={index} className={`confetti confetti-${index % 5}`} style={{ '--confetti-index': index } as CSSProperties} />
      ))}
      <span className="xp-flyup">+{xp} XP</span>
      <span className="sparkle-particle sparkle-particle-one">✦</span>
      <span className="sparkle-particle sparkle-particle-two">✧</span>
    </div>
  )
}

export function FlameStreak({ streak = 0, className = '' }: { streak?: number; className?: string }) {
  const titleId = useId()
  return (
    <svg className={`flame-streak${streak > 0 ? ' is-lit' : ''} ${className}`} viewBox="0 0 64 72" fill="none" role="img" aria-labelledby={titleId}>
      <title id={titleId}>{streak > 0 ? `${streak} day learning streak` : 'Start a new learning streak'}</title>
      <path d="M34 5c4 16-12 19-12 34 0 8 4 13 11 14 10 2 17-7 14-19 12 12 12 30-1 37-14 8-35-1-35-20 0-17 11-29 23-46Z" fill="#FF9F32" stroke="#874914" strokeWidth="4" strokeLinejoin="round" />
      <path d="M33 35c1 7-6 9-6 16 0 5 3 8 7 8 6 0 9-5 7-11 6 7 5 15-2 18-8 3-17-2-17-11 0-8 5-14 11-20Z" fill="#FFC800" />
      <circle cx="26" cy="45" r="2" fill="#643A21" />
      <circle cx="38" cy="45" r="2" fill="#643A21" />
      <path d="M28 51c2 2 6 2 8 0" stroke="#643A21" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
