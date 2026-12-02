import { useEffect, useState, type FormEvent } from 'react'
import { useStorefront } from '../state/StorefrontContext'
import { weboraHostedCheckout } from '../lib/payments/checkout'
import { api, apiPaths } from '../lib/api'
import type { CheckoutSessionRequest } from '../lib/payments/types'

type ContactForm = {
  fullName: string
  email: string
  phone: string
  country: string
  notes: string
}

const initialContact: ContactForm = {
  fullName: '',
  email: '',
  phone: '',
  country: 'SA',
  notes: '',
}

export function CheckoutPage() {
  const { page, ar, t, cart, money, total, navigate, setCart } = useStorefront()
  const [contact, setContact] = useState<ContactForm>(initialContact)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [returnStatus, setReturnStatus] = useState<'checking' | 'paid' | 'pending' | 'failed' | null>(null)

  useEffect(() => {
    if (page !== 'checkout') { setReturnStatus(null); return }
    const params = new URLSearchParams(window.location.search)
    if (params.get('payment') !== 'return') return
    const sessionId = params.get('session_id')
    if (!sessionId) { setReturnStatus('failed'); return }
    let active = true
    setReturnStatus('checking')
    api.get<{ status: 'paid' | 'pending' | 'failed' }>(apiPaths.payments.status(sessionId))
      .then(result => {
        if (!active) return
        const status = result.data?.status
        if (status === 'paid') { setReturnStatus('paid'); setCart([]) }
        else if (status === 'pending') setReturnStatus('pending')
        else setReturnStatus('failed')
      })
      .catch(() => { if (active) setReturnStatus('failed') })
    return () => { active = false }
  }, [page, setCart])

  if (page !== 'checkout') return null

  if (returnStatus) return (
    <section className="page-section narrow-page">
      <div className="page-heading"><div className="eyebrow"><span />{t('حالة الدفع','PAYMENT STATUS')}</div><h1>{t('تحديث حالة طلبك','Updating your order')}</h1></div>
      <div className={returnStatus === 'failed' ? 'payment-result payment-result-error' : 'payment-result'} role={returnStatus === 'failed' ? 'alert' : 'status'}>
        {returnStatus === 'checking' && <><span className="payment-result-mark">…</span><h2>{t('جارٍ التحقق من حالة الدفع','Verifying payment status')}</h2><p>{t('نراجع حالة العملية مع خادم الطلبات.','We are checking the transaction with the order service.')}</p></>}
        {returnStatus === 'paid' && <><span className="payment-result-mark">✓</span><h2>{t('تم تأكيد الدفع','Payment confirmed')}</h2><p>{t('تم تحديث حالة طلبك بنجاح. يمكنك متابعة تفاصيل الطلب من حسابك.','Your order has been updated. You can follow its details from your account.')}</p><button className="button button-dark" onClick={() => navigate('account')}>{t('الانتقال إلى حسابي','Go to my account')} ↗</button></>}
        {returnStatus === 'pending' && <><span className="payment-result-mark">◷</span><h2>{t('العملية قيد المعالجة','Payment is processing')}</h2><p>{t('لم يصل التأكيد النهائي بعد. يمكنك مراجعة حسابك بعد قليل.','Final confirmation has not arrived yet. Please check your account again shortly.')}</p><button className="button button-light" onClick={() => window.location.reload()}>{t('إعادة التحقق','Check again')}</button></>}
        {returnStatus === 'failed' && <><span className="payment-result-mark">!</span><h2>{t('تعذر التحقق من العملية','Unable to verify payment')}</h2><p>{t('لم نتمكن من تأكيد حالة العملية. لا تعاود الدفع قبل مراجعة حالة الطلب أو التواصل مع الدعم.','We could not verify the transaction. Do not retry payment until you review the order status or contact support.')}</p><button className="button button-dark" onClick={() => navigate('account')}>{t('الانتقال إلى حسابي','Go to my account')} ↗</button></>}
      </div>
    </section>
  )

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!cart.length || submitting) return
    setSubmitting(true)
    setError('')

    try {
      const payload: CheckoutSessionRequest = {
        customer: contact,
        items: cart.map(({ id, name, price, qty, kind }) => ({ id, name, price, qty, kind })),
        currency: 'SAR',
        successUrl: window.location.origin + '/checkout?payment=return&session_id={SESSION_ID}',
        cancelUrl: window.location.origin + '/cart?checkout=cancelled',
        locale: ar ? 'ar' : 'en',
      }
      const session = await weboraHostedCheckout.createCheckoutSession(payload)
      window.location.assign(session.checkoutUrl)
    } catch {
      setError(t(
        'تعذر بدء عملية الدفع حالياً. تحقق من بياناتك وحاول مرة أخرى.',
        'We could not start checkout right now. Please review your details and try again.',
      ))
      setSubmitting(false)
    }
  }

  const update = (field: keyof ContactForm, value: string) => {
    setContact(current => ({ ...current, [field]: value }))
  }

  return (
    <section className="page-section narrow-page">
      <div className="page-heading">
        <div className="eyebrow"><span />{t('الخطوة الأخيرة','FINAL STEP')}</div>
        <h1>{t('إتمام الطلب','Checkout')}</h1>
        <p>{t('أدخل بيانات التواصل لإكمال طلبك بأمان.','Enter your contact details to continue securely.')}</p>
      </div>

      {!cart.length ? (
        <div className="empty-state">
          <span className="account-empty-icon">▤</span>
          <h2>{t('سلتك فارغة','Your cart is empty')}</h2>
          <p>{t('أضف قالباً أو باقة قبل متابعة إتمام الطلب.','Add a template or plan before continuing to checkout.')}</p>
          <button className="button button-dark" onClick={() => navigate('templates')}>{t('استكشف القوالب','Explore templates')} ↗</button>
        </div>
      ) : (
        <div className="checkout-layout">
          <form className="quote-form checkout-form" onSubmit={submit}>
            <label>{t('الاسم الكامل','Full name')}
              <input autoComplete="name" required minLength={2} value={contact.fullName} onChange={event => update('fullName', event.target.value)} />
            </label>
            <label>{t('البريد الإلكتروني','Email')}
              <input type="email" autoComplete="email" required value={contact.email} onChange={event => update('email', event.target.value)} />
            </label>
            <label>{t('رقم الجوال','Phone')}
              <input type="tel" autoComplete="tel" required value={contact.phone} onChange={event => update('phone', event.target.value)} placeholder="+966 5X XXX XXXX" />
            </label>
            <label>{t('الدولة','Country')}
              <select value={contact.country} onChange={event => update('country', event.target.value)}>
                <option value="SA">{t('السعودية','Saudi Arabia')}</option>
                <option value="AE">{t('الإمارات','United Arab Emirates')}</option>
                <option value="YE">{t('اليمن','Yemen')}</option>
                <option value="KW">{t('الكويت','Kuwait')}</option>
                <option value="QA">{t('قطر','Qatar')}</option>
                <option value="BH">{t('البحرين','Bahrain')}</option>
                <option value="OM">{t('عُمان','Oman')}</option>
                <option value="OTHER">{t('دولة أخرى','Other')}</option>
              </select>
            </label>
            <label className="wide-field">{t('ملاحظات الطلب (اختياري)','Order notes (optional)')}
              <textarea rows={3} value={contact.notes} onChange={event => update('notes', event.target.value)} />
            </label>

            <div className="payment-method-card wide-field">
              <span className="payment-method-icon">⌑</span>
              <div><strong>{t('الدفع الإلكتروني الآمن','Secure online payment')}</strong><p>{t('ستنتقل إلى صفحة الدفع الآمنة لإتمام العملية.','You will continue to a secure payment page to complete your purchase.')}</p></div>
              <span className="payment-secure-mark">SSL</span>
            </div>

            {error && <div className="form-feedback form-feedback-error wide-field" role="alert">{error}</div>}
            <button className="button button-dark checkout-submit wide-field" type="submit" disabled={submitting}>
              {submitting ? t('جارٍ تجهيز الدفع…','Preparing checkout…') : t('المتابعة إلى الدفع','Continue to payment')}
              {!submitting && <span>↗</span>}
            </button>
            <p className="checkout-security-note wide-field">{t('لا تدخل بيانات بطاقتك في هذه الصفحة. تتم معالجة بيانات الدفع عبر صفحة الدفع الآمنة لمزوّد الخدمة.','Do not enter card details on this page. Payment details are handled on the payment provider’s secure checkout page.')}</p>
          </form>

          <aside className="order-summary">
            <h2>{t('ملخص الطلب','Order summary')}</h2>
            {cart.map(item => (
              <div className="checkout-summary-line" key={item.id}>
                <span>{item.name} × {item.qty}</span><strong>{money(item.price * item.qty)}</strong>
              </div>
            ))}
            <div className="summary-total"><span>{t('الإجمالي','Total')}</span><strong>{money(total)}</strong></div>
            <button className="text-link" type="button" onClick={() => navigate('cart')}>{t('العودة إلى السلة','Back to cart')} ↗</button>
          </aside>
        </div>
      )}
    </section>
  )
}
