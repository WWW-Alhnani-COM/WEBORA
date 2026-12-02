import type { CartLine } from '../../types/storefront'

export type CheckoutSessionRequest = {
  customer: {
    fullName: string
    email: string
    phone: string
    country: string
    notes?: string
  }
  items: Array<Pick<CartLine, 'id' | 'name' | 'price' | 'qty' | 'kind'>>
  currency: 'SAR'
  successUrl: string
  cancelUrl: string
  locale: 'ar' | 'en'
}

export type CheckoutSessionResponse = {
  sessionId: string
  checkoutUrl: string
  expiresAt?: string
}

export interface HostedPaymentProvider {
  createCheckoutSession(input: CheckoutSessionRequest): Promise<CheckoutSessionResponse>
}
