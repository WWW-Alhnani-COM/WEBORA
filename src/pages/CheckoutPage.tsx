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
  const [orderConfirmation, setOrderConfirmation] = useState<{ id: string; orderNumber: string; total: number; currency: string; status: string } | null>(null)

  if (page !== 'checkout') return null

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!cart.length || submitting || !signedIn) return
    setSubmitting(true)
    setError('')

    try {
      const result = await api.post<{ data: { id: string; orderNumber: string; total: number; currency: string; status: string } }>(apiPaths.checkout, {
        customer: contact,
        items: cart.map(({ id, name, price, qty, kind }) => ({ id, name, price, qty, kind })),
        currency: 'SAR',
        locale: ar ? 'ar' : 'en',
      })
      setOrderConfirmation(result.data.data)
      setCart([])
    } catch {
      setError(t(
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

      {orderConfirmation ? (
        <div className="success-panel" role="status">
          <span className="account-empty-icon">✓</span>
          <h2>{t('تم تسجيل طلبك بنجاح','Your order has been created')}</h2>
          <p>{t('رقم الطلب: ','Order number: ')}<strong>{orderConfirmation.orderNumber}</strong></p>
          <p>{t('إجمالي الطلب: ','Order total: ')}<strong>{money(orderConfirmation.total)}</strong></p>
          <p>{t('تم حفظ الطلب في حسابك، وسيتم تفعيل الدفع الإلكتروني بعد ربط بوابة الدفع.','Your order is saved to your account. Online payment will be enabled after the payment gateway is connected.')}</p>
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
              <div><strong>{t('الطلب والدفع الإلكتروني','Order and online payment')}</strong><p>{t('سيتم حفظ الطلب الآن. سيتم تفعيل الدفع الإلكتروني عند ربط بوابة الدفع.','Your order will be saved now. Online payment will be enabled when the payment gateway is connected.')}</p></div>
              <span className="payment-secure-mark">SAR</span>
            </div>

            {error && <div className="form-feedback form-feedback-error wide-field" role="alert">{error}</div>}
            <button className="button button-dark checkout-submit wide-field" type="submit" disabled={submitting}>
              {submitting ? t('جارٍ حفظ الطلب…','Saving order…') : t('تأكيد وحفظ الطلب','Confirm and save order')}
              {!submitting && <span>↗</span>}
            </button>
            <p className="checkout-security-note wide-field">{t('لن يتم خصم أي مبلغ في هذه المرحلة؛ الطلب سيبقى بانتظار تفعيل بوابة الدفع.','No payment will be collected at this stage; the order will remain awaiting payment gateway activation.')}</p>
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
