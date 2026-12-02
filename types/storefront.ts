export type Template = {
  id: string
  name: string
  category: string
  categoryEn: string
  description: string
  descriptionEn: string
  price: number
  badge?: string
  stack: string
}

export type CartLine = {
  id: string
  name: string
  price: number
  qty: number
  kind: 'template' | 'hosting'
}
