import { useId, useState, type ReactNode } from 'react'

type PetButtonProps = {
  name: string
  message: string
  className?: string
  children: ReactNode
}

function PetButton({ name, message, className = '', children }: PetButtonProps) {
  const [showMessage, setShowMessage] = useState(false)

  return (
    <span className={`study-pet-wrap ${className}`}>
      <button
        className="study-pet-button"
        type="button"
        aria-label={`${name}. ${showMessage ? message : 'Tap for encouragement'}`}
        onClick={() => setShowMessage((visible) => !visible)}
      >
        {children}
      </button>
      {showMessage && <span className="pet-speech" role="status">{message}</span>}
    </span>
  )
}

export function PulsePuppy({ sleeping = false, className = '' }: { sleeping?: boolean; className?: string }) {
  const titleId = useId()
  return (
    <PetButton name="Pulse Puppy" message="Keep that streak alive!">
      <svg className={`study-pet pulse-puppy${sleeping ? ' is-sleeping' : ' is-bouncy'} ${className}`} viewBox="0 0 120 100" fill="none" role="img" aria-labelledby={titleId}>
        <title id={titleId}>Pulse Puppy, a nursing study companion</title>
        <path d="M24 39C9 27 9 53 24 62m72-23c15-12 15 14 0 23" fill="#C77B46" stroke="#5B3D35" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M22 58c0-22 16-37 38-37s38 15 38 37-16 32-38 32S22 80 22 58Z" fill="#F0B879" stroke="#5B3D35" strokeWidth="4" />
        <ellipse cx="45" cy="55" rx="3" ry="5" fill="#25324B" />
        <ellipse cx="76" cy="55" rx="3" ry="5" fill="#25324B" />
        <path d="M55 65c3-4 8-4 11 0-1 7-10 8-11 0Z" fill="#D6786C" stroke="#5B3D35" strokeWidth="3" />
        <path d="M48 75c7 6 17 6 24 0" stroke="#5B3D35" strokeWidth="3" strokeLinecap="round" />
        <path d="M30 79c7 5 15 7 30 7s23-2 30-7" stroke="#0E8997" strokeWidth="7" strokeLinecap="round" />
        <circle cx="60" cy="84" r="8" fill="#E9FBFF" stroke="#0E8997" strokeWidth="3" />
        <path d="m60 79 2 4 4 1-4 2-2 4-2-4-4-2 4-1 2-4Z" fill="#EF6676" />
        {sleeping && <path d="M89 25h10m-5-8h8" stroke="#6B7C94" strokeWidth="3" strokeLinecap="round" />}
      </svg>
    </PetButton>
  )
}

export function MochiCat({ progress = 0, className = '' }: { progress?: number; className?: string }) {
  const titleId = useId()
  const complete = progress >= 100
  return (
    <PetButton name="Mochi Cat" message={complete ? 'Purr-fect work, nurse!' : "Let's do 10 today!"}>
      <span className={`mochi-cat-scene ${complete ? 'is-complete' : ''} ${className}`}>
        <svg className="study-pet mochi-cat" viewBox="0 0 140 130" fill="none" role="img" aria-labelledby={titleId}>
          <title id={titleId}>Mochi Cat sitting on nursing study books</title>
          <path d="M16 111h108v12H16z" fill="#945F3E" stroke="#563B36" strokeWidth="3" strokeLinejoin="round" />
          <path d="M22 91h92v20H22z" fill="#A987E8" stroke="#563B36" strokeWidth="3" />
          <path d="M16 72h100v19H16z" fill="#FFB54A" stroke="#563B36" strokeWidth="3" />
          <path d="M27 42 31 16l20 16m38 10-4-26-20 16" fill="#F5C8AA" stroke="#563B36" strokeWidth="4" strokeLinejoin="round" />
          <path d="M29 56c0-22 17-37 41-37s41 15 41 37-17 36-41 36-41-14-41-36Z" fill="#FFF9EC" stroke="#563B36" strokeWidth="4" />
          <path d="M48 54h.1m44 0h.1" stroke="#563B36" strokeWidth="6" strokeLinecap="round" />
          <path d="M66 65c2-3 6-3 8 0-1 6-7 6-8 0Z" fill="#E58A86" />
          <path d="M58 73c7 6 17 6 24 0m-34-5-11 2m57-2 11 2" stroke="#563B36" strokeWidth="3" strokeLinecap="round" />
          <path d="M48 40c7-8 16-10 24-10m4 0c11 0 19 5 25 13" stroke="#D8A97F" strokeWidth="3" strokeLinecap="round" />
          <path d="M46 95c-5 7-4 15 2 17 5 2 10-2 10-7m34-10c5 7 4 15-2 17-5 2-10-2-10-7" fill="#FFF9EC" stroke="#563B36" strokeWidth="3" />
          <path d="M62 88c2 6 14 6 16 0" stroke="#EF9BB2" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </span>
    </PetButton>
  )
}

export function PipParrot({ xp = 0, className = '' }: { xp?: number; className?: string }) {
  const titleId = useId()
  return (
    <PetButton name="Pip Parrot" message={xp > 0 ? 'You earned those XP! Keep soaring!' : 'You have got this, nurse!'}>
      <svg className={`study-pet pip-parrot${xp > 0 ? ' has-xp' : ''} ${className}`} viewBox="0 0 120 110" fill="none" role="img" aria-labelledby={titleId}>
        <title id={titleId}>Pip Parrot celebrating your learning milestones</title>
        <path d="M61 18c22-11 43 2 41 25-2 27-20 48-47 48-21 0-35-14-33-35 2-23 17-38 39-38Z" fill="#42C6A0" stroke="#28544D" strokeWidth="4" />
        <path className="parrot-wing" d="M39 54c-17 0-27 11-27 24 12 4 24 2 34-7" fill="#1DAA8A" stroke="#28544D" strokeWidth="4" strokeLinejoin="round" />
        <path d="M58 20c-4-15 4-20 13-17 8 3 6 12 3 19" fill="#FFC800" stroke="#28544D" strokeWidth="4" strokeLinejoin="round" />
        <circle cx="76" cy="39" r="11" fill="#FFFDF7" stroke="#28544D" strokeWidth="3" />
        <circle cx="79" cy="40" r="4" fill="#26354D" />
        <path d="m91 47 20 7-19 10-9-7 8-10Z" fill="#FF9F43" stroke="#28544D" strokeWidth="3" strokeLinejoin="round" />
        <path d="M52 88c-2 8-1 12 1 17m19-17c0 8 1 12 4 17" stroke="#28544D" strokeWidth="4" strokeLinecap="round" />
        <path d="M46 103h-9m40 0h9" stroke="#FF9F43" strokeWidth="4" strokeLinecap="round" />
        <path d="m52 67 5 5m7-9 2 8" stroke="#B2F2E0" strokeWidth="4" strokeLinecap="round" />
      </svg>
    </PetButton>
  )
}

export function MilestoneMascot({ type, className = '' }: { type: 'star' | 'flame' | 'book' | 'trophy'; className?: string }) {
  const titleId = useId()
  return (
    <svg className={`milestone-mascot milestone-mascot-${type} ${className}`} viewBox="0 0 64 64" fill="none" role="img" aria-labelledby={titleId}>
      <title id={titleId}>{type === 'star' ? 'First steps badge' : type === 'flame' ? 'Consistency streak badge' : type === 'book' ? 'Knowledge builder badge' : 'Clinical expert badge'}</title>
      <circle cx="32" cy="32" r="28" fill={type === 'flame' ? '#FFE8BF' : '#FFF3C0'} stroke="#704E17" strokeWidth="3" />
      {type === 'star' && <path d="m32 12 6 12 13 2-9.5 9.2 2.2 13L32 42l-11.7 6.2 2.2-13-9.5-9.2 13-2 6-12Z" fill="#FFC800" stroke="#704E17" strokeWidth="3" strokeLinejoin="round" />}
      {type === 'flame' && <path d="M33 12c2 11-7 14-7 23 0 7 4 11 10 11 8 0 13-7 11-16 8 10 5 23-4 27-10 5-25-1-25-15 0-9 6-16 15-30Z" fill="#FF8A32" stroke="#704E17" strokeWidth="3" strokeLinejoin="round" />}
      {type === 'book' && <><path d="M16 20h15c5 0 8 3 8 7v24H23c-4 0-7-3-7-7V20Zm32 0H33c-5 0-8 3-8 7v24h16c4 0 7-3 7-7V20Z" fill="#65C8F6" stroke="#285071" strokeWidth="3" strokeLinejoin="round" /><path d="m32 24 2 4 5 1-4 3 1 5-4-2-4 2 1-5-4-3 5-1 2-4Z" fill="#FFC800" /></>}
      {type === 'trophy' && <><path d="M22 15h20v14c0 9-4 14-10 14s-10-5-10-14V15Z" fill="#FFC800" stroke="#704E17" strokeWidth="3" /><path d="M22 21H13v7c0 7 5 10 12 9m17-16h9v7c0 7-5 10-12 9M32 43v8m-9 0h18" stroke="#704E17" strokeWidth="3" strokeLinecap="round" /></>}
    </svg>
  )
}

export function LeadershipStar() {
  return (
    <PetButton
      name="Leadership Star"
      message="You’ve got this, nurse! Keep leading with confidence!"
      className="category-sticker leadership-sticker leadership-star"
    >
      <MilestoneMascot type="star" />
    </PetButton>
  )
}
