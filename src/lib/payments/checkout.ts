import { api, apiPaths } from '../api'
import type { HostedPaymentProvider, CheckoutSessionRequest, CheckoutSessionResponse } from './types'

/**
 * Browser-side adapter for a provider-hosted checkout.
 * The backend owns provider credentials, signature verification, webhooks,
 * order totals, and payment confirmation. Never collect card data here.
 */
export const weboraHostedCheckout: HostedPaymentProvider = {
  async createCheckoutSession(input: CheckoutSessionRequest) {
    const result = await api.post<CheckoutSessionResponse>(
      apiPaths.payments.createCheckoutSession,
      input,
    )

    const session = result.data
    if (!session?.sessionId || !session.checkoutUrl) {
      throw new Error('The checkout service returned an invalid session.')
    }

    const destination = new URL(session.checkoutUrl)
    if (destination.protocol !== 'https:') {
      throw new Error('The checkout destination must use HTTPS.')
    }

    return session
  },
}
