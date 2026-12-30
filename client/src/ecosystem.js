export const divisions = [
  { id: 'education', name: 'Education', description: 'Learning and examination preparation for your next professional step.', icon: 'book', action: 'Enter Education', status: 'Available' },
  { id: 'agriculture', name: 'Agriculture', description: 'Explore commodities and discover opportunities in agricultural trade.', icon: 'leaf', action: 'Explore Agriculture', status: 'Preview' },
  { id: 'recruitment', name: 'Recruitment', description: 'Connecting talent and employers through a better hiring journey.', icon: 'people', action: 'Explore Recruitment', status: 'Preview' },
  { id: 'housing', name: 'Housing', description: 'Property discovery and owner/agent tools for the next move.', icon: 'house', action: 'Explore Housing', status: 'Preview' },
  { id: 'stores', name: 'Stores', description: 'A marketplace for verified vendors, products and customer orders.', icon: 'store', action: 'Explore Stores', status: 'Preview' },
]

export function getEcosystemRoute(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (['/', '/login', '/register', '/forgot-password', '/reset-password', '/divisions'].includes(path)) return { path }
  const match = /^\/(education|agriculture|recruitment|housing|stores)\/dashboard$/.exec(path)
  return match ? { path, division: match[1] } : { path, notFound: true }
}
