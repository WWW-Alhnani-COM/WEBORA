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
    downloads: '/api/v1/customer/downloads',
    invoices: '/api/v1/customer/invoices',
    supportTickets: '/api/v1/customer/support-tickets',
  },
  content: {
    pages: '/api/v1/content/pages',
    articles: '/api/v1/content/articles',
  },
} as const
