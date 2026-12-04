import { useState, type FormEvent } from 'react'
import { useStorefront } from '../state/StorefrontContext'
import { api, apiPaths } from '../lib/api'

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
  const { page, ar, t, cart, money, total, navigate, setCart, signedIn } = useStorefront()
  const [contact, setContact] = useState<ContactForm>(initialContact)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null)

  if (page !== 'checkout') return null

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!cart.length || submitting || !signedIn) return
    setSubmitting(true)
    setError('')

    try {
      let orderId = pendingOrderId
      if (!orderId) {
        const result = await api.post<{ data: { id: string } }>(apiPaths.checkout, {
          customer: contact,
          items: cart.map(({ id, name, price, qty, kind }) => ({ id, name, price, qty, kind })),
          currency: 'SAR',
          locale: ar ? 'ar' : 'en',
        })
        orderId = result.data.data.id
        setPendingOrderId(orderId)
      }

      const payment = await api.post<{ data: { sessionId: string; checkoutUrl: string } }>(
        apiPaths.payments.createCheckoutSession,
        { orderId },
      )
      const checkoutUrl = new URL(payment.data.data.checkoutUrl)
      const isPayTabsHost = checkoutUrl.hostname === 'paytabs.com'
        || checkoutUrl.hostname.endsWith('.paytabs.com')
        || checkoutUrl.hostname === 'paytabs.sa'
        || checkoutUrl.hostname.endsWith('.paytabs.sa')
      if (checkoutUrl.protocol !== 'https:' || !isPayTabsHost || !payment.data.data.sessionId) {
        throw new Error('Invalid PayTabs checkout response')
      }

      setCart([])
      window.location.assign(checkoutUrl.toString())
    } catch {
      setError(t(
        'تعذر بدء الدفع حالياً. إذا تم حفظ الطلب، يمكنك إعادة المحاولة دون إنشاء طلب جديد.',
        'We could not start payment. If the order was saved, you can retry without creating another order.',
      ))
    } finally {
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

      {!signedIn ? (
        <div className="empty-state">
          <span className="account-empty-icon">♙</span>
          <h2>{t('سجّل الدخول قبل تأكيد الطلب','Sign in before placing your order')}</h2>
          <p>{t('نحتاج إلى ربط الطلب بحسابك حتى تتمكن من متابعته من صفحة طلباتي.','Your order must be linked to your account so you can track it from your Orders page.')}</p>
          <button className="button button-dark" onClick={() => navigate('account')}>{t('تسجيل الدخول أو إنشاء حساب','Sign in or create an account')} ↗</button>
        </div>
      ) : !cart.length ? (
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
              <div><strong>{t('الطلب والدفع الإلكتروني','Order and online payment')}</strong><p>{t('سيتم حفظ الطلب الآن. سيتم تفعيل الدفع الإلكتروني عند ربط بوابة الدفع.','Your order will be saved now. Online payment will be enabled when the payment gateway is connected.')}</p></div>
              <span className="payment-secure-mark">SAR</span>
            </div>

            {error && <div className="form-feedback form-feedback-error wide-field" role="alert">{error}</div>}
            <button className="button button-dark checkout-submit wide-field" type="submit" disabled={submitting}>
              {submitting ? t('جارٍ الانتقال إلى الدفع…','Opening secure checkout…') : t('متابعة إلى الدفع','Continue to payment')}
              {!submitting && <span>↗</span>}
            </button>
            <p className="checkout-security-note wide-field">{t('لا تدخل بيانات البطاقة داخل WEBORA؛ ستُدخلها في صفحة PayTabs الآمنة.','Do not enter card details on WEBORA; enter them only on the secure PayTabs page.')}</p>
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
