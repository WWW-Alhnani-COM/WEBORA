import type { Template } from '../../data/catalog'
import { templatePathForId } from '../../config/routes'
import { useStorefront } from '../../state/StorefrontContext'

export function TemplateCard({ item }: { item: Template }) {
  const { ar, t, money, addToCart, setPage, setSelectedTemplate } = useStorefront()
  return <article className="product-card" key={item.id}>
    <button className="product-preview" onClick={() => { window.history.pushState({}, '', templatePathForId(item.id)); setPage('templates'); setSelectedTemplate(item); window.scrollTo({ top: 0, behavior: 'smooth' }) }} aria-label={t('عرض تفاصيل القالب','View template details')}>
      {item.imageUrl
        ? <img className="product-preview-image" src={item.imageUrl} alt={item.name} loading="lazy" />
        : <><span className="preview-window" aria-hidden="true"><i /><i /><i /></span><span className="preview-layout"><b>{item.id === 'dashboard' ? '01 / DATA' : item.id === 'realestate' ? 'PROPERTY' : 'WEBORA'}</b><strong>{ar ? item.name : item.categoryEn}</strong><small>{item.stack}</small><em>↗</em></span></>}
      {item.badge && <span className="product-badge">{ar ? item.badge : item.id === 'dashboard' ? 'NEW' : 'POPULAR'}</span>}
    </button>
    <div className="product-info"><div><span className="product-category">{ar ? item.category : item.categoryEn}</span><h3>{ar ? item.name : item.categoryEn}</h3><p>{ar ? item.description : item.descriptionEn}</p></div><div className="product-buy"><strong>{money(item.price)}</strong><button className="small-dark-button" onClick={() => addToCart({ id: item.id, name: ar ? item.name : item.categoryEn, price: item.price, qty: 1, kind: 'template' })}>{t('أضف للسلة','Add to cart')}</button></div></div>
  </article>
}
