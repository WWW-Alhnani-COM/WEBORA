import { useState, type FormEvent } from 'react'
import { useStorefront } from '../state/StorefrontContext'
import { api, apiPaths } from '../lib/api'

type QuoteForm = { name: string; email: string; serviceId: string; budget: string; details: string }
const emptyQuote: QuoteForm = { name: '', email: '', serviceId: '', budget: '', details: '' }

export function ServicesPage() {
  const { page, ar, t, services } = useStorefront()
  const [form, setForm] = useState<QuoteForm>(emptyQuote)
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [error, setError] = useState('')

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
        <div className="eyebrow"><span />{t('حلول حسب الطلب','MADE FOR YOUR BUSINESS')}</div>
        <h1>{t('خدمات التطوير الرقمي','Digital development services')}</h1>
        <p>{t('حلول تقنية مصممة وفق احتياجات مشروعك، من الفكرة إلى الإطلاق والتطوير.','Digital solutions shaped around your business, from idea to launch and beyond.')}</p>
      </div>
      <div className="service-grid full-service-grid">
        {services.map((service, index) => (
          <article className="service-card" key={service.id}>
            <span className="service-number">0{index + 1}</span>
            <h3>{ar ? service.title : service.en}</h3>
            <p>{ar ? service.desc : service.enDesc}</p>
            <strong>{ar ? service.price : service.priceEn || service.price}</strong>
            <button type="button" onClick={() => { update('serviceId', service.id); document.getElementById('quote-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>
              {t('اطلب عرض سعر','Request a quote')} ↗
            </button>
          </article>
        ))}
      </div>
      <div className="quote-panel" id="quote-form">
        <div>
          <div className="eyebrow"><span />{t('ابدأ مشروعك','START A PROJECT')}</div>
          <h2>{t('اطلب عرض سعر مخصص','Request a custom quote')}</h2>
          <p>{t('شاركنا تفاصيل مشروعك وسيتواصل معك فريق ويبورا لمناقشة الخطوات التالية.','Tell us about your project and the WEBORA team will follow up about next steps.')}</p>
          <div className="quote-contact-points"><span>✓ {t('مراجعة احتياج المشروع','Project scope review')}</span><span>✓ {t('تحديد النطاق والمدة','Scope and timeline')}</span><span>✓ {t('عرض واضح للتكلفة','Clear cost estimate')}</span></div>
        </div>
        {status === 'success' ? (
          <div className="success-panel" role="status">
            <span className="account-empty-icon">✓</span>
            <strong>{t('تم استلام طلبك بنجاح.','Your request has been received.')}</strong>
            <p>{t('سنراجع التفاصيل ونتواصل معك عبر بيانات التواصل التي أدخلتها.','We will review the details and contact you using the information you provided.')}</p>
            <button className="button button-light" type="button" onClick={() => setStatus('idle')}>{t('إرسال طلب آخر','Send another request')}</button>
          </div>
        ) : (
          <form className="quote-form" onSubmit={submit}>
            <label>{t('الاسم','Name')}<input required minLength={2} value={form.name} onChange={event => update('name', event.target.value)} placeholder={t('اسمك الكامل','Your full name')} autoComplete="name" /></label>
            <label>{t('البريد الإلكتروني','Email')}<input type="email" required value={form.email} onChange={event => update('email', event.target.value)} placeholder="name@example.com" autoComplete="email" /></label>
            <label>{t('نوع الخدمة','Service')}<select required value={form.serviceId} onChange={event => update('serviceId', event.target.value)}><option value="" disabled>{t('اختر الخدمة','Choose a service')}</option>{services.map(service => <option key={service.id} value={service.id}>{ar ? service.title : service.en}</option>)}</select></label>
            <label>{t('ميزانيتك التقريبية (ر.س)','Approximate budget (SAR)')}<select value={form.budget} onChange={event => update('budget', event.target.value)}><option value="">{t('اختر الميزانية','Select a budget')}</option>{['أقل من 1,000','1,000 – 3,000','3,000 – 7,000','أكثر من 7,000','غير محدد'].map(value => <option key={value} value={value}>{value}</option>)}</select></label>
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
