export const pageRoutes = {
  home: '/',
  templates: '/templates',
  services: '/services',
  hosting: '/hosting',
  account: '/account',
  cart: '/cart',
  checkout: '/checkout',
  about: '/about',
  contact: '/contact',
  faq: '/faq',
  blog: '/blog',
  privacy: '/privacy',
  terms: '/terms',
  licenses: '/licenses',
  refunds: '/refunds',
  notFound: '/404',
} as const

export type PageRoute = keyof typeof pageRoutes

const routeEntries = Object.entries(pageRoutes) as [PageRoute, string][]

export function templatePathForId(id: string): string {
  return '/templates/' + encodeURIComponent(id)
}

export function resolveTemplateId(pathname: string): string | null {
  const match = pathname.match(/^\/templates\/([^/]+)\/?$/)
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}

export function resolvePage(pathname: string): PageRoute {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (resolveTemplateId(path)) return 'templates'
  return routeEntries.find(([, route]) => route === path)?.[0] ?? 'notFound'
}

export function pathForPage(page: PageRoute): string {
  return pageRoutes[page]
}
