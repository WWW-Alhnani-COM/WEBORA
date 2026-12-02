import { createContext, useContext, type ReactNode, type Dispatch, type SetStateAction, type FormEvent } from 'react'
import { categories, hostingPlans, services, templates } from '../data/catalog'
import type { CartLine, Template } from '../types/storefront'
import type { PageRoute } from '../config/routes'

type Service = (typeof services)[number]
type HostingPlan = (typeof hostingPlans)[number]
type AccountTab = 'overview' | 'orders' | 'downloads' | 'subscriptions' | 'support'

export interface StorefrontState {
  page: PageRoute
  ar: boolean
  t: (arabic: string, english: string) => string
  navigate: (next: PageRoute) => void
  setPage: Dispatch<SetStateAction<PageRoute>>
  templates: Template[]
  services: Service[]
  categories: string[]
  category: string
  setCategory: Dispatch<SetStateAction<string>>
  search: string
  setSearch: Dispatch<SetStateAction<string>>
  selectedTemplate: Template | null
  setSelectedTemplate: Dispatch<SetStateAction<Template | null>>
  money: (amount: number) => string
  addToCart: (line: CartLine) => void
  visibleTemplates: Template[]
  quoteSent: boolean
  setQuoteSent: Dispatch<SetStateAction<boolean>>
  submitQuote: (event: FormEvent<HTMLFormElement>) => void
  billingCycle: 'monthly' | 'annual'
  setBillingCycle: Dispatch<SetStateAction<'monthly' | 'annual'>>
  hostingPlans: HostingPlan[]
  domainName: string
  setDomainName: Dispatch<SetStateAction<string>>
  domainMessage: string
  setDomainMessage: Dispatch<SetStateAction<string>>
  checkDomain: () => void
  cart: CartLine[]
  changeQty: (id: string, delta: number) => void
  subtotal: number
  discount: number
  couponCode: string
  setCouponCode: Dispatch<SetStateAction<string>>
  setCouponApplied: Dispatch<SetStateAction<boolean>>
  couponApplied: boolean
  total: number
  setCart: Dispatch<SetStateAction<CartLine[]>>
  orderPlaced: boolean
  submitCheckout: (event: FormEvent<HTMLFormElement>) => void
  setOrderPlaced: Dispatch<SetStateAction<boolean>>
  signedIn: boolean
  setSignedIn: Dispatch<SetStateAction<boolean>>
  accountEmail: string
  setAccountEmail: Dispatch<SetStateAction<string>>
  accountTab: AccountTab
  setAccountTab: Dispatch<SetStateAction<AccountTab>>
}

const StorefrontContext = createContext<StorefrontState | null>(null)

export function StorefrontProvider({ value, children }: { value: StorefrontState; children: ReactNode }) {
  return <StorefrontContext.Provider value={value}>{children}</StorefrontContext.Provider>
}

export function useStorefront(): StorefrontState {
  const context = useContext(StorefrontContext)
  if (!context) throw new Error('useStorefront must be used inside StorefrontProvider')
  return context
}
