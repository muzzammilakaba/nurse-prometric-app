import { useId } from 'react'

type AvatarVariant = 'nia' | 'amina' | 'sam' | 'mariam'

const avatarDetails: Record<AvatarVariant, { name: string; skin: string; hair: string; scrub: string; headwrap?: string }> = {
  nia: { name: 'Nia', skin: '#F2B883', hair: '#26354D', scrub: '#13AFC0' },
  amina: { name: 'Amina', skin: '#A96548', hair: '#26354D', scrub: '#9B7AE8', headwrap: '#F4C5DE' },
  sam: { name: 'Sam', skin: '#D99A70', hair: '#394357', scrub: '#56B98B' },
  mariam: { name: 'Mariam', skin: '#E8B28B', hair: '#593D36', scrub: '#FF9A52', headwrap: '#7AC7E8' },
}

export function NurseAvatar({ variant = 'nia', size = 46, className = '' }: { variant?: AvatarVariant; size?: number; className?: string }) {
  const titleId = useId()
  const nurse = avatarDetails[variant]
  return (
    <svg className={`nurse-avatar-art ${className}`} width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-labelledby={titleId}>
      <title id={titleId}>{nurse.name}, a Nigrum nurse learner</title>
      <circle cx="32" cy="32" r="30" fill="#FFF0C2" />
      <path d="M9 64c2-15 10-23 23-23s21 8 23 23H9Z" fill={nurse.scrub} stroke="#254461" strokeWidth="3" strokeLinejoin="round" />
      <path d="M20 26c0-12 5-19 12-19s12 7 12 19-5 18-12 18-12-6-12-18Z" fill={nurse.skin} stroke="#473943" strokeWidth="3" />
      {nurse.headwrap
        ? <path d="M18 28C16 9 24 3 32 3s16 7 14 25l-5-8c-5 1-13 1-19-1l-4 9Z" fill={nurse.headwrap} stroke="#473943" strokeWidth="3" strokeLinejoin="round" />
        : <path d="M19 25C16 12 22 4 32 4s16 8 13 21l-5-7c-5 3-14 3-21 1Z" fill={nurse.hair} stroke="#473943" strokeWidth="3" strokeLinejoin="round" />}
      <path d="M25 27h.1m14 0h.1" stroke="#27334A" strokeWidth="4" strokeLinecap="round" />
      <path d="M28 34c2 2 6 2 8 0" stroke="#9D4A45" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M27 43 32 50l5-7" fill="#FFFDF7" stroke="#254461" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M32 50v8m0-7c-8 0-8 7-2 7 2 0 2-3 2-7Zm0 0c8 0 8 7 2 7-2 0-2-3-2-7Z" stroke="#FFC800" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}
