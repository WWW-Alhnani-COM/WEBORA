import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import './customer-billing.css'

type BillingRecord = {
  id: string
  planName?: string
  billingCycle?: string
  price?: number
  status?: string
  startsAt?: string
  endsAt?: string
  nextBillingAt?: string
  domain?: string
  invoiceNumber?: string
  total?: number
  currency?: string
  issuedAt?: string
  dueAt?: string
}
type Props = {
  mode: 'subscriptions' | 'invoices'
  ar: boolean
  t: (arabic: string, english: string) => string
  money: (amount: number) => string
}

const statusText = (status: string | undefined, ar: boolean) => {
  const labels: Record<string, [string, string]> = {
    pending_payment: ['بانتظار الدفع', 'Awaiting payment'],
    active: ['نشط', 'Active'],
    suspended: ['معلق', 'Suspended'],
    cancelled: ['ملغي', 'Cancelled'],
    expired: ['منتهي', 'Expired'],
    draft: ['مسودة', 'Draft'],
    issued: ['صادرة', 'Issued'],
    paid: ['مدفوعة', 'Paid'],
    overdue: ['متأخرة', 'Overdue'],
    void: ['ملغاة', 'Void'],
    refunded: ['مستردة', 'Refunded'],
  }
  return labels[status ?? '']?.[ar ? 0 : 1] ?? status ?? '—'
}
const dateText = (value: string | undefined, ar: boolean) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(ar ? 'ar-SA' : 'en-US', { dateStyle: 'medium' }).format(date)
}

export function CustomerBillingPanel({ mode, ar, t, money }: Props) {
  const [records, setRecords] = useState<BillingRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const path = mode === 'subscriptions' ? '/api/v1/customer/subscriptions' : '/api/v1/customer/invoices'
    api.get<{ data: BillingRecord[] }>(path)
      .then(response => { if (active) setRecords(response.data.data ?? []) })
      .catch(() => { if (active) { setRecords([]); setError(mode === 'subscriptions' ? t('تعذر تحميل الاشتراكات.','Could not load subscriptions.') : t('تعذر تحميل الفواتير.','Could not load invoices.')) } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [mode])

  const subscriptions = mode === 'subscriptions'
  return <div className="account-content-card">
    <div className="account-card-heading"><div><h3>{subscriptions ? t('اشتراكاتي','My subscriptions') : t('فواتيري','My invoices')}</h3><p>{subscriptions ? t('خطط الاستضافة والخدمات المرتبطة بحسابك.','Hosting plans and services linked to your account.') : t('المستندات المالية المرتبطة بطلباتك.','Billing documents linked to your orders.')}</p></div></div>
    {error && <p className="form-feedback form-feedback-error" role="alert">{error}</p>}
    {loading ? <div className="account-empty">{t('جارٍ التحميل…','Loading…')}</div> : records.length === 0 ? <div className="account-empty"><span className="account-empty-icon">{subscriptions ? '◷' : '▣'}</span><h3>{subscriptions ? t('لا توجد اشتراكات مسجلة','No subscriptions recorded') : t('لا توجد فواتير مسجلة','No invoices recorded')}</h3><p>{t('ستظهر السجلات هنا عند ربطها بحسابك.','Records will appear here when they are linked to your account.')}</p></div> :
      <div className="customer-billing-list">{records.map(record => <article className="customer-billing-row" key={record.id}>
        <div><strong>{subscriptions ? record.planName : record.invoiceNumber}</strong><small>{subscriptions ? (record.billingCycle === 'annual' ? t('سنوي','Annual') : t('شهري','Monthly')) : dateText(record.issuedAt, ar)}</small>{subscriptions && record.domain && <small>{record.domain}</small>}</div>
        <div><b>{statusText(record.status, ar)}</b><strong>{money(Number(subscriptions ? record.price : record.total) || 0)}</strong><small>{subscriptions ? t('موعد التجديد: ','Next billing: ') + dateText(record.nextBillingAt, ar) : t('الاستحقاق: ','Due: ') + dateText(record.dueAt, ar)}</small></div>
      </article>)}</div>}
  </div>
}
