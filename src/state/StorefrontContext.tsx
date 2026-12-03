import { createContext, useContext, type ReactNode, type Dispatch, type SetStateAction } from 'react'
import { hostingPlans, services } from '../data/catalog'
import type { CartLine, Template } from '../types/storefront'
import type { PageRoute } from '../config/routes'

export type Service = { id:string; title:string; en:string; desc:string; enDesc:string; price:string; priceEn:string }
export type HostingPlan = { id:string; name:string; en:string; price:number; annualPrice:number; period:string; enPeriod:string; features:string[]; enFeatures:string[]; featured?:boolean }
export type NavigationItem = { id:string; label:string; labelEn?:string; href:string; group?:string; position?:number }
export type StoreSettings = { storeName:string; tagline:string; supportEmail:string; whatsapp:string; currency:'SAR'; locale:'ar'|'en' }
type AccountTab = 'overview' | 'orders' | 'downloads' | 'subscriptions' | 'support'

export interface StorefrontState {
  page: PageRoute
  ar: boolean
  t: (arabic: string, english: string) => string
  navigate: (next: PageRoute) => void
  setPage: Dispatch<SetStateAction<PageRoute>>
  templates: Template[]
  services: Service[]
  navigation: NavigationItem[]
  storeSettings: StoreSettings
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
  total: number
  setCart: Dispatch<SetStateAction<CartLine[]>>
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
