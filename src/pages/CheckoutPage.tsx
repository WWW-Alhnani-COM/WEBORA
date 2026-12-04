import { useEffect, useState, type FormEvent } from 'react'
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
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [paymentReturn, setPaymentReturn] = useState<{ orderId: string; paymentStatus: string; total?: number; currency?: string } | null>(null)

  useEffect(() => {
    if (page !== 'checkout') return
    const params = new URLSearchParams(window.location.search)
    const orderId = params.get('orderId')
    if (params.get('payment') !== 'processing' || !orderId) return
    let active = true
    let checks = 0
    let timer: ReturnType<typeof setInterval> | undefined
    const refreshStatus = async () => {
      try {
        const response = await api.get<{ data: { paymentStatus: string; total?: number; currency?: string } }>(apiPaths.payments.status(orderId))
        if (!active) return
        const status = response.data.data
        setPaymentReturn({ orderId, ...status })
        checks += 1
        if (status.paymentStatus === 'paid' || status.paymentStatus === 'failed' || checks >= 12) {
          if (timer) clearInterval(timer)
        }
      } catch {
        checks += 1
        if (checks >= 12 && timer) clearInterval(timer)
      }
    }
    void refreshStatus()
    timer = setInterval(() => { void refreshStatus() }, 2500)
    return () => { active = false; if (timer) clearInterval(timer) }
  }, [page])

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
      const session = await api.post<{ data: { sessionId: string; checkoutUrl: string } }>(
        apiPaths.payments.createCheckoutSession,
        { orderId },
      )
      const checkoutUrl = new URL(session.data.data.checkoutUrl)
      if (checkoutUrl.protocol !== 'https:') throw new Error('Invalid payment destination.')
      setPendingOrderId(null)
      setCart([])
      window.location.assign(checkoutUrl.toString())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t(
        'تعذر حفظ طلبك حالياً. تحقق من تسجيل الدخول والسلة وحاول مرة أخرى.',
        'We could not save your order. Check your sign-in and cart, then try again.',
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

      {paymentReturn ? (
        <div className="success-panel" role="status">
          <span className="account-empty-icon">{paymentReturn.paymentStatus === 'paid' ? '✓' : '…'}</span>
          <h2>{paymentReturn.paymentStatus === 'paid'
            ? t('تم تأكيد الدفع بنجاح','Payment confirmed')
            : paymentReturn.paymentStatus === 'failed'
              ? t('لم تكتمل عملية الدفع','Payment was not completed')
              : t('جارٍ التحقق من الدفع','Verifying payment')}</h2>
          <p>{paymentReturn.paymentStatus === 'paid'
            ? t('تم تأكيد العملية. يمكنك متابعة تفاصيل الطلب من حسابك.','Your payment is confirmed. You can view the order in your account.')
            : t('قد يستغرق وصول تأكيد بوابة الدفع لحظات. حدّث صفحة طلباتك إذا لم تتغير الحالة.','The payment provider may take a moment to confirm the transaction. Refresh your orders if the status has not changed.')}</p>
          <p>{t('رقم الطلب: ','Order: ')}<strong>{paymentReturn.orderId}</strong></p>
          <button className="button button-dark" onClick={() => navigate('account')}>{t('متابعة طلباتي','View my orders')} ↗</button>
        </div>
      ) : !signedIn ? (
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
              <div><strong>{t('الطلب والدفع الإلكتروني','Order and online payment')}</strong><p>{t('سيتم توجيهك إلى صفحة PayTabs الآمنة لإتمام الدفع.','You will be redirected to the secure PayTabs page to complete payment.')}</p></div>
              <span className="payment-secure-mark">SAR</span>
            </div>

            {error && <div className="form-feedback form-feedback-error wide-field" role="alert">{error}</div>}
            <button className="button button-dark checkout-submit wide-field" type="submit" disabled={submitting}>
              {submitting ? t('جارٍ حفظ الطلب…','Saving order…') : t('المتابعة إلى الدفع','Continue to payment')}
              {!submitting && <span>↗</span>}
            </button>
            <p className="checkout-security-note wide-field">{t('سيتم إتمام الدفع في صفحة PayTabs المستضافة. لا تُدخل بيانات البطاقة إلا داخل صفحة PayTabs.','Payment is completed on PayTabs hosted checkout. Enter card details only on PayTabs.')}</p>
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
