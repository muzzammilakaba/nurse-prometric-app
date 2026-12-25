export function DashikiMotif({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 360 260"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M66 26 180 130 294 26M82 26 180 116 278 26M98 26l82 74 82-74" stroke="currentColor" strokeWidth="2" />
      <path d="M66 234 180 130 294 234M82 234l98-90 98 90M98 234l82-74 82 74" stroke="currentColor" strokeWidth="2" />
      <path d="m180 35 16 15-16 15-16-15 16-15Zm0 160 16 15-16 15-16-15 16-15Z" fill="#F5C542" />
      <path d="m180 100 30 30-30 30-30-30 30-30Z" fill="#F5C542" />
      <path d="m180 112 18 18-18 18-18-18 18-18Z" fill="#164A9C" />
      <path d="m122 50 9 9-9 9-9-9 9-9Zm116 0 9 9-9 9-9-9-9-9Zm-116 142 9 9-9 9-9-9 9-9Zm116 0 9 9-9 9-9-9 9-9Z" fill="#78B82A" />
      <circle cx="180" cy="50" r="4" fill="#D82C87" />
      <circle cx="180" cy="210" r="4" fill="#D94B43" />
      <path d="M50 130h50m160 0h50" stroke="currentColor" strokeWidth="2" strokeDasharray="3 7" />
    </svg>
  )
}

export function DashikiDivider({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 1200 24"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M0 12h1200" stroke="currentColor" strokeWidth="1" strokeDasharray="2 7" />
      <path d="m24 12 7-7 7 7-7 7-7-7Zm38 0 7-7 7 7-7 7-7-7Zm38 0 7-7 7 7-7 7-7-7Zm1024 0 7-7 7 7-7 7-7-7Zm38 0 7-7 7 7-7 7-7-7Z" fill="#F5C542" />
      <path d="m600 2 10 10-10 10-10-10L600 2Z" fill="#164A9C" />
      <path d="m600 7 5 5-5 5-5-5 5-5Z" fill="#78B82A" />
    </svg>
  )
}
