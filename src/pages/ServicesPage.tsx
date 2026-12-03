import { useEffect, useState, type FormEvent } from 'react'
import { useStorefront } from '../state/StorefrontContext'
import { api, apiPaths } from '../lib/api'

type ServicesCopy = Record<string, string | string[]>
type QuoteForm = { name: string; email: string; serviceId: string; budget: string; details: string }
const emptyQuote: QuoteForm = { name: '', email: '', serviceId: '', budget: '', details: '' }

export function ServicesPage() {
  const { page, ar, t, services } = useStorefront()
  const [form, setForm] = useState<QuoteForm>(emptyQuote)
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [error, setError] = useState('')
  const [copy, setCopy] = useState<ServicesCopy>({})

  useEffect(() => {
    if (page !== 'services') return
    let active = true
    api.get<{ data: { content?: string } }>('/api/v1/content/pages/services')
      .then(response => {
        if (!active) return
        try { setCopy(JSON.parse(response.data.data.content ?? '{}') as ServicesCopy) }
        catch { setCopy({}) }
      })
      .catch(() => { if (active) setCopy({}) })
    return () => { active = false }
  }, [page])

  if (page !== 'services') return null

  const update = (field: keyof QuoteForm, value: string) => setForm(current => ({ ...current, [field]: value }))
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (status === 'loading') return
    setStatus('loading')
    setError('')
    try {
      await api.post(apiPaths.services.quoteRequests, {
        ...form,
        budget: form.budget || undefined,
      })
      setStatus('success')
      setForm(emptyQuote)
    } catch {
      setStatus('error')
      setError(t(
        'تعذر إرسال طلبك الآن. يرجى المحاولة مرة أخرى بعد قليل.',
        'Your request could not be sent. Please try again in a moment.',
      ))
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div className="eyebrow"><span />{(ar ? copy.heroEyebrow : copy.heroEyebrowEn) ?? ''}</div>
        <h1>{(ar ? copy.heroHeading : copy.heroHeadingEn) ?? ''}</h1>
        <p>{(ar ? copy.heroDescription : copy.heroDescriptionEn) ?? ''}</p>
      </div>
      <div className="service-grid full-service-grid">
        {services.map((service, index) => (
          <article className="service-card" key={service.id}>
            <span className="service-number">0{index + 1}</span>
            <h3>{ar ? service.title : service.en}</h3>
            <p>{ar ? service.desc : service.enDesc}</p>
            <strong>{ar ? service.price : service.priceEn}</strong>
            <button type="button" onClick={() => { update('serviceId', service.id); document.getElementById('quote-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>
              {t('اطلب عرض سعر','Request a quote')} ↗
            </button>
          </article>
        ))}
      </div>
      <div className="quote-panel" id="quote-form">
        <div>
          <div className="eyebrow"><span />{(ar ? copy.quoteEyebrow : copy.quoteEyebrowEn) ?? ''}</div>
          <h2>{(ar ? copy.quoteHeading : copy.quoteHeadingEn) ?? ''}</h2>
          <p>{(ar ? copy.quoteDescription : copy.quoteDescriptionEn) ?? ''}</p>
          <div className="quote-contact-points"><span>✓ {(Array.isArray(ar ? copy.benefitsAr : copy.benefitsEn) ? (ar ? copy.benefitsAr : copy.benefitsEn as string[])[0] : '')}</span><span>✓ {(Array.isArray(ar ? copy.benefitsAr : copy.benefitsEn) ? (ar ? copy.benefitsAr : copy.benefitsEn as string[])[1] : '')}</span><span>✓ {(Array.isArray(ar ? copy.benefitsAr : copy.benefitsEn) ? (ar ? copy.benefitsAr : copy.benefitsEn as string[])[2] : '')}</span></div>
        </div>
        {status === 'success' ? (
          <div className="success-panel" role="status">
            <span className="account-empty-icon">✓</span>
            <strong>{(ar ? copy.successTitle : copy.successTitleEn) ?? ''}</strong>
            <p>{(ar ? copy.successDescription : copy.successDescriptionEn) ?? ''}</p>
            <button className="button button-light" type="button" onClick={() => setStatus('idle')}>{t('إرسال طلب آخر','Send another request')}</button>
          </div>
        ) : (
          <form className="quote-form" onSubmit={submit}>
            <label>{t('الاسم','Name')}<input required minLength={2} value={form.name} onChange={event => update('name', event.target.value)} placeholder={t('اسمك الكامل','Your full name')} autoComplete="name" /></label>
            <label>{t('البريد الإلكتروني','Email')}<input type="email" required value={form.email} onChange={event => update('email', event.target.value)} placeholder="name@example.com" autoComplete="email" /></label>
            <label>{t('نوع الخدمة','Service')}<select required value={form.serviceId} onChange={event => update('serviceId', event.target.value)}><option value="" disabled>{t('اختر الخدمة','Choose a service')}</option>{services.map(service => <option key={service.id} value={service.id}>{ar ? service.title : service.en}</option>)}</select></label>
            <label>{t('ميزانيتك التقريبية (ر.س)','Approximate budget (SAR)')}<select value={form.budget} onChange={event => update('budget', event.target.value)}><option value="">{t('اختر الميزانية','Select a budget')}</option>{(Array.isArray(ar ? copy.budgetOptionsAr : copy.budgetOptionsEn) ? (ar ? copy.budgetOptionsAr : copy.budgetOptionsEn as string[]) : []).map(value => <option key={value} value={value}>{value}</option>)}</select></label>
            <label className="wide-field">{t('تفاصيل المشروع','Project details')}<textarea required minLength={15} rows={4} value={form.details} onChange={event => update('details', event.target.value)} placeholder={t('اكتب وصفاً مختصراً لما تحتاجه...','Briefly describe what you need...')} /></label>
            {status === 'error' && <div className="form-feedback form-feedback-error wide-field" role="alert">{error}</div>}
            <button className="button button-dark wide-field" type="submit" disabled={status === 'loading'}>
              {status === 'loading' ? t('جارٍ إرسال الطلب…','Sending request…') : t('إرسال طلب عرض السعر','Submit quote request')} ↗
            </button>
          </form>
        )}
      </div>
    </section>
  )
}
