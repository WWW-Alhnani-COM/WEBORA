/**
 * Proposed REST contract for the future WEBORA backend.
 * These paths are not live until a backend implements them.
 */
export const apiPaths = {
  auth: {
    register: '/api/v1/auth/register',
    login: '/api/v1/auth/login',
    logout: '/api/v1/auth/logout',
    refresh: '/api/v1/auth/refresh',
    forgotPassword: '/api/v1/auth/forgot-password',
    resetPassword: '/api/v1/auth/reset-password',
    me: '/api/v1/auth/me',
  },
  catalog: {
    categories: '/api/v1/catalog/categories',
    products: '/api/v1/catalog/products',
    product: (slug: string) => '/api/v1/catalog/products/' + encodeURIComponent(slug),
  },
  contactMessages: '/api/v1/contact-messages',
  services: {
    list: '/api/v1/services',
    quoteRequests: '/api/v1/service-requests',
  },
  hosting: {
    plans: '/api/v1/hosting/plans',
    subscriptions: '/api/v1/customer/subscriptions',
    domainAvailability: '/api/v1/domains/availability',
  },
  cart: '/api/v1/cart',
  checkout: '/api/v1/checkout',
  payments: {
    createCheckoutSession: '/api/v1/payments/checkout-sessions',
    status: (paymentId: string) => '/api/v1/payments/' + encodeURIComponent(paymentId),
  },
  customer: {
    profile: '/api/v1/customer/profile',
    orders: '/api/v1/customer/orders',
    order: (id: string) => '/api/v1/customer/orders/' + encodeURIComponent(id),
    downloads: '/api/v1/customer/downloads',
    invoices: '/api/v1/customer/invoices',
    supportTickets: '/api/v1/customer/support-tickets',
  },
  content: {
    page: (slug: string) => '/api/v1/content/pages/' + encodeURIComponent(slug),
    articles: '/api/v1/content/articles',
    navigation: '/api/v1/content/navigation',
    storeSettings: '/api/v1/content/store-settings',
  },
  admin: {
    login: '/api/v1/admin/auth/login', logout: '/api/v1/admin/auth/logout', me: '/api/v1/admin/auth/me',
    orders: '/api/v1/admin/orders', products: '/api/v1/admin/products', categories: '/api/v1/admin/categories',
    services: '/api/v1/admin/services', quotes: '/api/v1/admin/service-requests', customers: '/api/v1/admin/customers',
    subscriptions: '/api/v1/admin/subscriptions', invoices: '/api/v1/admin/invoices', support: '/api/v1/admin/support-tickets',
    pages: '/api/v1/admin/content/pages', articles: '/api/v1/admin/content/articles',
    promotions: '/api/v1/admin/promotions', payments: '/api/v1/admin/payments',
    hostingPlans: '/api/v1/admin/hosting/plans', domains: '/api/v1/admin/domains',
    banners: '/api/v1/admin/content/banners', navigation: '/api/v1/admin/content/navigation',
    roles: '/api/v1/admin/roles', reports: '/api/v1/admin/reports',
    auditLogs: '/api/v1/admin/audit-logs', storeSettings: '/api/v1/admin/settings/store',
  },
} as const
