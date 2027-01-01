function DivisionSectionNav({ sections }) {
  if (!sections.length) return null

  return (
    <nav className="division-nav" aria-label="Division workspace sections">
      {sections.map(({ id, label }) => (
        <a key={id} href={`#${id}`}>{label}</a>
      ))}
    </nav>
  )
}

export default DivisionSectionNav
