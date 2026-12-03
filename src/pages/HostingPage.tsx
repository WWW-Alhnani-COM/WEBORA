import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useStorefront } from '../state/StorefrontContext'

export function HostingPage() {
  const { page,ar,t,whatsapp,billingCycle,setBillingCycle,hostingPlans,money,addToCart,navigate,domainName,setDomainName,domainMessage,setDomainMessage,checkDomain } = useStorefront()
  const [copy, setCopy] = useState<Record<string, string>>({})
  useEffect(() => {
    if (page !== 'hosting') return
    let active = true
    api.get<{ data: { content?: string } }>('/api/v1/content/pages/hosting')
      .then(response => { if (active) { try { setCopy(JSON.parse(response.data.data.content ?? '{}')) } catch { setCopy({}) } } })
      .catch(() => { if (active) setCopy({}) })
    return () => { active = false }
  }, [page])
  return (
    page === 'hosting' && <section className="page-section"><div className="page-heading"><div className="eyebrow"><span />{(ar ? copy.eyebrow : copy.eyebrowEn) ?? ''}</div><h1>{(ar ? copy.heading : copy.headingEn) ?? ''}</h1><p>{(ar ? copy.description : copy.descriptionEn) ?? ''}</p></div><div className="billing-switch"><span>{t('دورة الفوترة','Billing cycle')}</span><div><button className={billingCycle === 'monthly' ? 'active' : ''} onClick={() => setBillingCycle('monthly')}>{t('شهري','Monthly')}</button><button className={billingCycle === 'annual' ? 'active' : ''} onClick={() => setBillingCycle('annual')}>{t('سنوي','Yearly')} <small>{t('شهران مجاناً','2 months free')}</small></button></div></div><div className="hosting-grid">{hostingPlans.map(plan => <article className={plan.featured ? 'hosting-card featured' : 'hosting-card'} key={plan.id}>{plan.featured && <span className="plan-tag">{t('الأكثر اختياراً','POPULAR')}</span>}<h2>{ar ? plan.name : plan.en}</h2><div className="plan-price">{money(billingCycle === 'annual' ? plan.annualPrice : plan.price)}<small> / {billingCycle === 'annual' ? t('سنوياً','year') : ar ? plan.period : plan.enPeriod}</small></div><ul>{(ar ? plan.features : plan.enFeatures).map(feature => <li key={feature}>✓ {feature}</li>)}</ul><button className={plan.featured ? 'button button-dark' : 'button button-light'} onClick={() => { addToCart({ id: 'hosting-'+plan.id, name: t('استضافة '+plan.name, plan.en+' hosting'), price: billingCycle === 'annual' ? plan.annualPrice : plan.price, qty: 1, kind: 'hosting' }); navigate('cart') }}>{t('اختر الباقة','Choose plan')}</button></article>)}</div><div className="domain-panel"><div><h2>{(ar ? copy.domainHeading : copy.domainHeadingEn) ?? ''}</h2><p>{(ar ? copy.domainDescription : copy.domainDescriptionEn) ?? ''}</p><div className="domain-search"><input value={domainName} onChange={event => { setDomainName(event.target.value); setDomainMessage('') }} placeholder="yourbrand.com" aria-label={t('اسم النطاق','Domain name')} /><button className="button button-dark" onClick={checkDomain}>{t('تحقق من النطاق','Check domain')}</button></div>{domainMessage && <p className="domain-feedback" role="status">{domainMessage}</p>}</div><a className="button button-light" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">{(ar ? copy.domainCta : copy.domainCtaEn) ?? ''} ↗</a></div><p className="disclaimer">{(ar ? copy.disclaimer : copy.disclaimerEn) ?? ''}</p></section>
  )
}
