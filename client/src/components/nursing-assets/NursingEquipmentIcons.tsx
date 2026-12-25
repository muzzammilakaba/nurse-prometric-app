import { useId } from 'react'

type EquipmentName = 'iv' | 'syringe' | 'thermometer' | 'cuff' | 'pill-bottle' | 'clipboard' | 'stopwatch' | 'book'

const equipmentTitles: Record<EquipmentName, string> = {
  iv: 'IV fluid bag',
  syringe: 'Syringe',
  thermometer: 'Thermometer',
  cuff: 'Blood pressure cuff',
  'pill-bottle': 'Medicine bottle',
  clipboard: 'Nursing clipboard',
  stopwatch: 'Stopwatch',
  book: 'Nursing study book',
}

export function NursingEquipmentIcon({ name, size = 48, className = '' }: { name: EquipmentName; size?: number; className?: string }) {
  const titleId = useId()
  return (
    <svg className={`equipment-icon equipment-icon-${name} ${className}`} width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-labelledby={titleId}>
      <title id={titleId}>{equipmentTitles[name]}</title>
      {name === 'iv' && <><path d="M20 10h24v30H20z" fill="#D9F6FF" stroke="#285071" strokeWidth="3" strokeLinejoin="round" /><path d="M25 17h14v14H25z" fill="#78D7F3" /><path d="M32 40v9m0 0c-7 0-7 8 0 8s7-8 0-8Z" stroke="#285071" strokeWidth="3" strokeLinecap="round" /><path d="M25 7v3m14-3v3" stroke="#285071" strokeWidth="3" strokeLinecap="round" /><path d="M32 19v10m-5-5h10" stroke="#FFFDF7" strokeWidth="3" strokeLinecap="round" /></>}
      {name === 'syringe' && <><path d="m19 44 26-26 8 8-26 26-8-8Z" fill="#DFF5FF" stroke="#285071" strokeWidth="3" strokeLinejoin="round" /><path d="m15 40 9 9m22-35 9 9m-6-12 8 8m-43 38 5-5m21-25 7 7m-14-1 7 7" stroke="#285071" strokeWidth="3" strokeLinecap="round" /><path d="m12 52-5 5" stroke="#285071" strokeWidth="3" strokeLinecap="round" /></>}
      {name === 'thermometer' && <><rect x="25" y="9" width="14" height="37" rx="7" fill="#FFFDF7" stroke="#285071" strokeWidth="3" /><circle cx="32" cy="48" r="10" fill="#FF8C86" stroke="#285071" strokeWidth="3" /><path d="M32 20v27m-8-24h5m-5 8h5" stroke="#E95C63" strokeWidth="4" strokeLinecap="round" /><path d="M46 15h8m-8 9h6" stroke="#FFB84A" strokeWidth="3" strokeLinecap="round" /></>}
      {name === 'cuff' && <><path d="M10 22c0-5 4-9 9-9h14v25H19c-5 0-9-4-9-9v-7Z" fill="#93D8F4" stroke="#285071" strokeWidth="3" /><path d="M33 25h7c8 0 8 13 8 18" stroke="#285071" strokeWidth="3" strokeLinecap="round" /><circle cx="48" cy="48" r="8" fill="#FFFDF7" stroke="#285071" strokeWidth="3" /><path d="M48 48l4-4m-10 13h12" stroke="#E88447" strokeWidth="3" strokeLinecap="round" /><path d="M16 20h11m-11 8h11" stroke="#FFFDF7" strokeWidth="3" strokeLinecap="round" /></>}
      {name === 'pill-bottle' && <><path d="M22 21h20l4 7v25H18V28l4-7Z" fill="#FDE6A8" stroke="#6E5225" strokeWidth="3" strokeLinejoin="round" /><path d="M24 11h16v11H24z" fill="#FF8F8F" stroke="#6E5225" strokeWidth="3" /><path d="M18 34h28" stroke="#6E5225" strokeWidth="3" /><path d="M26 41h12m-6-6v12" stroke="#E37761" strokeWidth="3" strokeLinecap="round" /></>}
      {name === 'clipboard' && <><rect x="14" y="12" width="36" height="43" rx="5" fill="#FFFDF7" stroke="#285071" strokeWidth="3" /><path d="M24 9h16v10H24z" fill="#FFC800" stroke="#285071" strokeWidth="3" /><path d="m22 30 3 3 5-6m2 3h10m-20 10 3 3 5-6m2 3h10" stroke="#58CC02" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></>}
      {name === 'stopwatch' && <><circle cx="32" cy="36" r="21" fill="#FFE9A7" stroke="#704E17" strokeWidth="3" /><path d="M27 9h10m-5 0v6m15 2 5-5" stroke="#704E17" strokeWidth="3" strokeLinecap="round" /><path d="M32 22v14l9 5" stroke="#E98F36" strokeWidth="4" strokeLinecap="round" /><circle cx="32" cy="36" r="3" fill="#704E17" /></>}
      {name === 'book' && <><path d="M12 15c10-4 17-2 20 2v36c-5-5-13-6-20-2V15Z" fill="#D9F1FF" stroke="#285071" strokeWidth="3" strokeLinejoin="round" /><path d="M52 15c-10-4-17-2-20 2v36c5-5 13-6 20-2V15Z" fill="#FFFDF7" stroke="#285071" strokeWidth="3" strokeLinejoin="round" /><path d="M18 24h8m-8 7h8m12-7h8m-8 7h8" stroke="#1CB0F6" strokeWidth="3" strokeLinecap="round" /><path d="m32 9 2 4 5 1-4 3 1 5-4-2-4 2 1-5-4-3 5-1 2-4Z" fill="#FFC800" /></>}
    </svg>
  )
}
