import { createContext, useContext, type ReactNode } from 'react'

export type StorefrontState = Record<string, any>
const StorefrontContext = createContext<StorefrontState | null>(null)

export function StorefrontProvider({ value, children }: { value: StorefrontState; children: ReactNode }) {
  return <StorefrontContext.Provider value={value}>{children}</StorefrontContext.Provider>
}

export function useStorefront() {
  const context = useContext(StorefrontContext)
  if (!context) throw new Error('useStorefront must be used inside StorefrontProvider')
  return context
}
