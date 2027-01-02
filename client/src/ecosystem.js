export const divisions = [
  { id: 'education', name: 'Education', description: 'Learning, examination preparation, Stores, and Careers in one dashboard.', icon: 'book', action: 'Enter Education', status: 'Available' },
]

export function getEcosystemRoute(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (['/', '/login', '/register', '/forgot-password', '/reset-password'].includes(path)) return { path }
  const match = /^\/(education)\/dashboard$/.exec(path)
  return match ? { path, division: match[1] } : { path, notFound: true }
}
