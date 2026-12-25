import { useId } from 'react'

type NurseNiaMascotProps = {
  className?: string
  waving?: boolean
  mini?: boolean
}

export function NurseNiaMascot({ className = '', waving = false, mini = false }: NurseNiaMascotProps) {
  const titleId = useId()

  return (
    <svg
      className={`nurse-nia${waving ? ' is-waving' : ''}${mini ? ' nurse-nia-mini' : ''} ${className}`}
      viewBox="0 0 240 230"
      fill="none"
      role="img"
      aria-labelledby={titleId}
    >
      <title id={titleId}>Nurse Nia, your friendly nursing study companion</title>
      <ellipse cx="120" cy="214" rx="72" ry="10" fill="#0B1D50" opacity=".14" />
      <g className="nia-body">
        <path d="M66 207c4-42 21-65 54-65s50 23 54 65H66Z" fill="#13AFC0" stroke="#17385F" strokeWidth="4" strokeLinejoin="round" />
        <path d="M105 145 120 164l15-19" fill="#FFFDF7" stroke="#17385F" strokeWidth="4" strokeLinejoin="round" />
        <path d="M117 164h6l6 43h-18l6-43Z" fill="#1788B8" />
        <path d="M120 79c-32 0-51 26-51 55 0 26 20 42 51 42s51-16 51-42c0-29-19-55-51-55Z" fill="#F2B883" stroke="#17385F" strokeWidth="4" />
        <path d="M72 119c-7-28 3-55 27-66 16-8 39-7 54 5 17 13 21 34 15 58-7-8-13-19-15-30-13 12-36 19-69 17-3 6-7 12-12 16Z" fill="#26354D" stroke="#17385F" strokeWidth="4" strokeLinejoin="round" />
        <path d="M89 117c0-4 3-7 7-7s7 3 7 7M137 117c0-4 3-7 7-7s7 3 7 7" stroke="#17385F" strokeWidth="4" strokeLinecap="round" />
        <path d="M106 137c8 8 20 8 28 0" stroke="#9D4A45" strokeWidth="4" strokeLinecap="round" />
        <path d="M94 129c-5 0-9 4-9 9 0 4 3 7 7 7M146 129c5 0 9 4 9 9 0 4-3 7-7 7" fill="#EA8C82" opacity=".65" />
        <path d="M73 80c4-22 23-37 47-37s43 15 47 37l-7 10H80l-7-10Z" fill="#FFFDF7" stroke="#17385F" strokeWidth="4" strokeLinejoin="round" />
        <path d="M120 52v19m-9-9h18" stroke="#FFC800" strokeWidth="6" strokeLinecap="round" />
        <path d="M92 159c4 19 14 29 28 29s24-10 28-29" stroke="#17385F" strokeWidth="4" strokeLinecap="round" />
        <path d="M120 188v9m0 0c-22-1-24 15-12 18 10 2 12-8 12-18Zm0 0c22-1 24 15 12 18-10 2-12-8-12-18Z" stroke="#FFC800" strokeWidth="4" strokeLinecap="round" />
        <path d="M75 158c-20-8-33-4-36 8-3 10 6 18 17 16l18-6" fill="#13AFC0" stroke="#17385F" strokeWidth="4" strokeLinejoin="round" />
        <g className="nia-wave-arm">
          <path d="M165 158c19-8 31-4 35 7 3 10-5 18-16 17l-18-5" fill="#13AFC0" stroke="#17385F" strokeWidth="4" strokeLinejoin="round" />
          <path d="M183 166c-1-14 3-24 13-27 7-2 14 3 13 10-1 5-6 7-10 7 8-1 13 3 12 9-1 7-9 9-17 5l-11-4Z" fill="#F2B883" stroke="#17385F" strokeWidth="4" strokeLinejoin="round" />
          <path d="M198 145v5m7-3-2 5m7 1-5 3" stroke="#17385F" strokeWidth="3" strokeLinecap="round" />
        </g>
        <path d="M82 207h76" stroke="#FFC800" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  )
}
