export type Identifier = string
export type CurrencyCode = 'SAR'
export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error' | 'empty'

export interface Money {
  amount: number
  currency: CurrencyCode
}

export interface DigitalProduct {
  id: Identifier
  slug: string
  name: string
  description: string
  price: Money
  categoryId: Identifier
  isPublished: boolean
}

export interface ServiceRequestInput {
  name: string
  email: string
  serviceId: Identifier
  budget?: string
  details: string
}

export interface CheckoutContact {
  fullName: string
  email: string
  phone: string
  country: string
  notes?: string
}

export interface CustomerOrder {
  id: Identifier
  number: string
  status: 'pending' | 'paid' | 'processing' | 'completed' | 'cancelled' | 'refunded'
  total: Money
  createdAt: string
}

export interface CustomerSubscription {
  id: Identifier
  planName: string
  status: 'pending' | 'active' | 'suspended' | 'cancelled' | 'expired'
  currentPeriodEnd: string
}
