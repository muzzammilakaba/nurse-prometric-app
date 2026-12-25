import { useId } from 'react'

type CategoryId = 'fundamentals' | 'adult' | 'maternal-child' | 'leadership'

export function CategoryMascot({ categoryId, className = '' }: { categoryId: CategoryId; className?: string }) {
  const titleId = useId()
  const title = {
    fundamentals: 'Nursing fundamentals: bandage, medicine, and heart',
    adult: 'Adult nursing: smiling anatomical heart and stethoscope',
    'maternal-child': 'Maternal-child nursing: baby bottle and swaddled baby',
    leadership: 'Nursing leadership: starred clipboard and care team',
  }[categoryId]

  return (
    <svg className={`category-mascot category-mascot-${categoryId} ${className}`} viewBox="0 0 88 88" fill="none" role="img" aria-labelledby={titleId}>
      <title id={titleId}>{title}</title>
      <circle cx="44" cy="44" r="40" fill="var(--mascot-halo, #E7F7FF)" />
      {categoryId === 'fundamentals' && (
        <>
          <path d="m20 48 25-25 16 16-25 25-16-16Z" fill="#FFFDF7" stroke="#285071" strokeWidth="3" strokeLinejoin="round" />
          <path d="m31 37 16 16m-8-24 16 16" stroke="#1CB0F6" strokeWidth="3" />
          <path d="M56 19c4-4 11-4 15 0s4 11 0 15L59 46 47 34l9-15Z" fill="#FF92B6" stroke="#753950" strokeWidth="3" strokeLinejoin="round" />
          <path d="m55 29 10-10m-8 17 12-12" stroke="#FFFDF7" strokeWidth="3" strokeLinecap="round" />
          <path d="M48 67c9-6 16-12 16-19a8 8 0 0 0-15-4 8 8 0 0 0-15 4c0 7 7 13 14 19Z" fill="#FF6D82" stroke="#7D3547" strokeWidth="3" strokeLinejoin="round" />
          <path d="M40 49h5l3-5 3 10 3-5h5" stroke="#FFFDF7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {categoryId === 'adult' && (
        <>
          <path d="M45 24c-7-7-15-2-15 6-8-4-15 3-12 11 2 6 9 8 14 12-1 11 7 19 16 16 8-3 9-12 8-18 10-4 17-11 12-19-4-6-12-6-17-1-1-3-3-5-6-7Z" fill="#FF6A72" stroke="#77394C" strokeWidth="3" strokeLinejoin="round" />
          <path d="M35 36c3-4 9-4 12 0m-16 10c4-4 8-3 11 1m11-9 8 3" stroke="#77394C" strokeWidth="3" strokeLinecap="round" />
          <path d="M23 18v12a9 9 0 0 0 18 0V18m-21 0h7m8 0h7m-17 12h8" stroke="#1C789E" strokeWidth="3" strokeLinecap="round" />
          <path d="M41 39c0 12 7 19 17 19" stroke="#1C789E" strokeWidth="3" strokeLinecap="round" />
          <circle cx="60" cy="58" r="5" fill="#A9E9F5" stroke="#1C789E" strokeWidth="3" />
        </>
      )}
      {categoryId === 'maternal-child' && (
        <>
          <path d="M53 15h12v8l4 4v31c0 5-4 8-10 8s-10-3-10-8V27l4-4v-8Z" fill="#FFFDF7" stroke="#704E48" strokeWidth="3" strokeLinejoin="round" />
          <path d="M53 36h16v13H53z" fill="#FFB861" stroke="#704E48" strokeWidth="3" />
          <path d="M56 18h6m-2 2v7" stroke="#704E48" strokeWidth="3" strokeLinecap="round" />
          <path d="M22 51c0-11 9-18 21-18 11 0 20 7 20 17 0 11-9 19-20 19-12 0-21-7-21-18Z" fill="#F6C49B" stroke="#704E48" strokeWidth="3" />
          <path d="M23 48c4-13 14-19 25-15 6 2 9 7 11 13l-9-3-7 6-8-4-12 5Z" fill="#FFDBA8" stroke="#704E48" strokeWidth="3" strokeLinejoin="round" />
          <path d="M34 53h.1m17 0h.1m-13 8c3 2 6 2 9 0" stroke="#704E48" strokeWidth="3" strokeLinecap="round" />
          <path d="m25 33 4-6m25 8 5-6" stroke="#FF7993" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {categoryId === 'leadership' && (
        <>
          <path d="M22 20h39v48H22z" fill="#FFFDF7" stroke="#513D6B" strokeWidth="3" strokeLinejoin="round" />
          <path d="M31 16h21v9H31z" fill="#CE82FF" stroke="#513D6B" strokeWidth="3" strokeLinejoin="round" />
          <path d="m42 31 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z" fill="#FFC800" stroke="#806019" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M31 57h22m-22 6h15" stroke="#806019" strokeWidth="3" strokeLinecap="round" />
          <circle cx="66" cy="58" r="12" fill="#A6E5D1" stroke="#315D58" strokeWidth="3" />
          <path d="M59 73c1-7 4-11 8-11s7 4 8 11" fill="#50B999" stroke="#315D58" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="66" cy="55" r="4" fill="#F3BE91" stroke="#315D58" strokeWidth="2.5" />
        </>
      )}
    </svg>
  )
}

export function AccuracyTargetMascot({ className = '' }: { className?: string }) {
  const titleId = useId()
  return (
    <svg className={`accuracy-mascot ${className}`} viewBox="0 0 72 72" fill="none" role="img" aria-labelledby={titleId}>
      <title id={titleId}>A cheerful target hit by a stethoscope arrow</title>
      <circle cx="34" cy="38" r="24" fill="#FFFDF7" stroke="#17385F" strokeWidth="3" />
      <circle cx="34" cy="38" r="15" fill="#FFC8C2" stroke="#17385F" strokeWidth="3" />
      <circle cx="34" cy="38" r="6" fill="#58CC02" stroke="#17385F" strokeWidth="3" />
      <path d="M52 19 65 7m-6 0h6v6" stroke="#17385F" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9 10v12a9 9 0 0 0 18 0V10m-21 0h7m10 0h7" stroke="#1CB0F6" strokeWidth="3" strokeLinecap="round" />
      <path d="M18 31c0 14 7 20 18 20" stroke="#1CB0F6" strokeWidth="3" strokeLinecap="round" />
      <circle cx="36" cy="51" r="4" fill="#FFFDF7" stroke="#17385F" strokeWidth="2.5" />
    </svg>
  )
}

export function AnswerBadge({ correct, className = '' }: { correct: boolean; className?: string }) {
  const titleId = useId()
  return (
    <svg className={`answer-badge-art ${className}`} viewBox="0 0 40 40" fill="none" role="img" aria-labelledby={titleId}>
      <title id={titleId}>{correct ? 'Correct answer' : 'Review this answer'}</title>
      <circle cx="20" cy="20" r="17" fill={correct ? '#58CC02' : '#FF9600'} stroke={correct ? '#398400' : '#B45D00'} strokeWidth="3" />
      {correct
        ? <path d="m11 20 6 6 12-13" stroke="#FFFDF7" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        : <><path d="M20 11v11" stroke="#FFFDF7" strokeWidth="4" strokeLinecap="round" /><circle cx="20" cy="28" r="2" fill="#FFFDF7" /></>}
    </svg>
  )
}
