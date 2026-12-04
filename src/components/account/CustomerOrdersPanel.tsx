import { useEffect, useState } from 'react'
import { api, ApiError } from '../../lib/api'
import './customer-orders.css'

type OrderItem = { name: string; quantity: number; unitPrice?: number | null; total?: number | null }
type OrderDownload = { id: string; filename: string; size: number; url: string; expiresAt: string }
type CustomerOrder = {
  id: string
  orderNumber: string
  createdAt: string
  status: string
  paymentStatus?: string
  currency?: string
  total?: number | null
  subtotal?: number | null
  discount?: number | null
  itemsCount?: number
  items?: OrderItem[]
  customerName?: string
  notes?: string
  fulfillmentStatus?: string
  updatedAt?: string
}
type Props = {
  compact?: boolean
  ar: boolean
  t: (arabic: string, english: string) => string
  money: (amount: number) => string
  onViewAll?: () => void
  onCountChange?: (count: number) => void
}

const statusLabels: Record<string, [string, string]> = {
  pending_payment: ['بانتظار الدفع', 'Awaiting payment'],
  not_started: ['لم يبدأ الدفع', 'Not started'],
  confirmed: ['تم تأكيد الطلب', 'Order confirmed'],
  processing: ['قيد التنفيذ', 'Processing'],
  failed: ['فشل الدفع', 'Payment failed'],
  payment_review: ['الدفع قيد المراجعة', 'Payment under review'],
  paid: ['مدفوع', 'Paid'],
  in_progress: ['قيد التنفيذ', 'In progress'],
  completed: ['مكتمل', 'Completed'],
  cancelled: ['ملغي', 'Cancelled'],
  refunded: ['مسترد', 'Refunded'],
  pending: ['قيد الانتظار', 'Pending'],
}

function statusLabel(status: string, ar: boolean) {
  const label = statusLabels[status?.toLowerCase()] ?? [status || 'غير محدد', status || 'Unspecified']
  return ar ? label[0] : label[1]
}

function formatDate(value: string, ar: boolean) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(ar ? 'ar-SA' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function CustomerOrdersPanel({ compact = false, ar, t, money, onViewAll, onCountChange }: Props) {
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [selected, setSelected] = useState<CustomerOrder | null>(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState('')
  const [downloads, setDownloads] = useState<OrderDownload[]>([])
  const [downloadsLoading, setDownloadsLoading] = useState(false)
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null)

  const loadOrders = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get<{ data: CustomerOrder[] }>('/api/v1/customer/orders')
      const loadedOrders = Array.isArray(response.data?.data) ? response.data.data : []
      setOrders(loadedOrders)
      onCountChange?.(loadedOrders.length)
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 401
        ? t('انتهت جلستك. سجّل الدخول مجدداً لعرض طلباتك.', 'Your session expired. Sign in again to view your orders.')
        : t('تعذر تحميل الطلبات حالياً. حاول تحديث الصفحة.', 'Orders could not be loaded. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadOrders() }, [])

  const canRetryPayment = (order: CustomerOrder) => {
    const payment = (order.paymentStatus ?? '').toLowerCase()
    const status = (order.status ?? '').toLowerCase()
    return payment !== 'paid' && payment !== 'refunded'
      && status !== 'cancelled' && status !== 'refunded'
      && ['not_started', 'pending', 'failed', ''].includes(payment)
  }

  const retryPayment = async (order: CustomerOrder) => {
    if (!canRetryPayment(order) || payingOrderId) return
    setPayingOrderId(order.id)
    setError('')
    try {
      const response = await api.post<{ data: { sessionId: string; checkoutUrl: string } }>(
        '/api/v1/payments/checkout-sessions',
        { orderId: order.id },
      )
      const checkoutUrl = new URL(response.data.data.checkoutUrl)
      if (checkoutUrl.protocol !== 'https:' || !response.data.data.sessionId)
        throw new Error(t('رابط الدفع الذي أعادته البوابة غير صالح.', 'The payment provider returned an invalid checkout link.'))
      window.location.assign(checkoutUrl.toString())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('تعذر بدء محاولة الدفع. حاول مرة أخرى.', 'Could not start payment. Please try again.'))
      setPayingOrderId(null)
    }
  }

  const openOrder = async (order: CustomerOrder) => {
    setDetailLoading(true)
    setError('')
    try {
      const response = await api.get<{ data: CustomerOrder }>('/api/v1/customer/orders/' + encodeURIComponent(order.id))
      setSelected(response.data.data)
      setDownloads([])
      if (response.data.data.paymentStatus?.toLowerCase() === 'paid') {
        setDownloadsLoading(true)
        try {
          const result = await api.get<{ data: OrderDownload[] }>('/api/v1/customer/orders/' + encodeURIComponent(order.id) + '/downloads')
          setDownloads(result.data.data ?? [])
        } catch { setDownloads([]) }
        finally { setDownloadsLoading(false) }
      }
    } catch {
      setError(t('تعذر تحميل تفاصيل الطلب.', 'Could not load order details.'))
    } finally {
      setDetailLoading(false)
    }
  }

  if (selected && !compact) {
    const order = selected
    return <section className="customer-orders">
      <button className="customer-orders-back" onClick={() => setSelected(null)}>← {t('العودة إلى طلباتي', 'Back to my orders')}</button>
      <div className="customer-order-detail-head">
        <div><span>{t('تفاصيل الطلب', 'ORDER DETAILS')}</span><h3>#{order.orderNumber}</h3><p>{formatDate(order.createdAt, ar)}</p></div>
        <strong className={'customer-order-status status-' + order.status}>{statusLabel(order.status, ar)}</strong>
      </div>
      <div className="customer-order-progress">
        {['pending_payment', 'payment_review', 'paid', 'in_progress', 'completed'].map((status, index) => {
          const stages = ['pending_payment', 'payment_review', 'paid', 'in_progress', 'completed']
          const current = stages.indexOf(order.status)
          const passed = current >= index
          return <div className={passed ? 'customer-order-stage passed' : 'customer-order-stage'} key={status}>
            <i>{passed ? '✓' : index + 1}</i><span>{statusLabel(status, ar)}</span>
          </div>
        })}
      </div>
      {error && <p className="customer-orders-error" role="alert">{error}</p>}
      <div className="customer-order-lines">
        <h4>{t('المنتجات والخدمات', 'Items')}</h4>
        {(order.items ?? []).length === 0 ? <p>{t('لا توجد تفاصيل عناصر مسجلة لهذا الطلب.', 'No line items are recorded for this order.')}</p> : (order.items ?? []).map((item, index) => <div className="customer-order-line" key={index}>
          <div><strong>{item.name}</strong><span>{t('الكمية', 'Qty')}: {item.quantity}</span></div>
          <b>{money(item.total ?? (item.unitPrice ?? 0) * item.quantity)}</b>
        </div>)}
      </div>
      <div className="customer-order-total">
        {order.subtotal != null && <p><span>{t('المجموع الفرعي', 'Subtotal')}</span><b>{money(order.subtotal)}</b></p>}
        {order.discount != null && <p><span>{t('الخصم', 'Discount')}</span><b>{money(order.discount)}</b></p>}
        <p className="grand-total"><span>{t('الإجمالي', 'Total')}</span><strong>{order.total == null ? '—' : money(order.total)}</strong></p>
      </div>
      {canRetryPayment(order) && <div className="customer-order-payment-action">
        <button onClick={() => void retryPayment(order)} disabled={payingOrderId !== null}>
          {payingOrderId === order.id ? t('جارٍ تجهيز الدفع…', 'Preparing payment…') : t('إتمام الدفع الآن', 'Complete payment now')} ↗
        </button>
      </div>}
      <div className="customer-order-downloads">
        <h4>{t('ملفات التنزيل','Available downloads')}</h4>
        {order.paymentStatus?.toLowerCase() !== 'paid'
          ? <p>{t('ستتاح الملفات بعد تأكيد دفع الطلب.','Files become available after payment is confirmed.')}</p>
          : downloadsLoading ? <p>{t('جارٍ تجهيز روابط التنزيل…','Preparing download links…')}</p>
          : downloads.length ? downloads.map(file => <a key={file.id} href={file.url} rel="noreferrer">{file.filename} ↓</a>)
          : <p>{t('لا توجد ملفات مرتبطة بهذا الطلب بعد.','No files are attached to this order yet.')}</p>}
      </div>
      <div className="customer-order-meta">
        <p><span>{t('حالة الدفع', 'Payment status')}</span><b>{statusLabel(order.paymentStatus ?? 'pending', ar)}</b></p>
        {order.updatedAt && <p><span>{t('آخر تحديث', 'Last updated')}</span><b>{formatDate(order.updatedAt, ar)}</b></p>}
        {order.notes && <p><span>{t('ملاحظات الطلب', 'Order notes')}</span><b>{order.notes}</b></p>}
      </div>
    </section>
  }

  const visibleOrders = compact ? orders.slice(0, 4) : orders
  return <section className="customer-orders">
    <div className="customer-orders-heading">
      <div><h3>{t(compact ? 'أحدث الطلبات' : 'طلباتي', compact ? 'Recent orders' : 'My orders')}</h3><p>{t('طلباتك المسجلة وحالة تنفيذ كل طلب.', 'Your recorded orders and their current status.')}</p></div>
      {compact && <button onClick={onViewAll}>{t('عرض الكل', 'View all')} ↗</button>}
      {!compact && <button onClick={() => void loadOrders()} disabled={loading}>{t('تحديث', 'Refresh')} ↻</button>}
    </div>
    {error && <p className="customer-orders-error" role="alert">{error}</p>}
    {loading ? <div className="customer-orders-state">{t('جارٍ تحميل طلباتك…', 'Loading your orders…')}</div>
      : orders.length === 0 ? <div className="customer-orders-state"><span>▤</span><h4>{t('لا توجد طلبات حتى الآن', 'No orders yet')}</h4><p>{t('ستظهر طلباتك هنا بعد تسجيلها في حسابك.', 'Your orders will appear here once they are placed and linked to your account.')}</p></div>
      : <div className="customer-orders-list">{visibleOrders.map(order => <article className="customer-order-card" key={order.id}>
        <div><span>{t('رقم الطلب', 'ORDER')} #{order.orderNumber}</span><strong>{order.total == null ? '—' : money(order.total)}</strong><small>{formatDate(order.createdAt, ar)}</small></div>
        <div><b className={'customer-order-status status-' + order.status}>{statusLabel(order.status, ar)}</b><small>{t('عدد العناصر', 'Items')}: {order.itemsCount ?? order.items?.length ?? 0}</small>{!compact && canRetryPayment(order) && <button className="customer-order-pay-button" onClick={() => void retryPayment(order)} disabled={payingOrderId !== null}>
            {payingOrderId === order.id ? t('جارٍ التجهيز…', 'Preparing…') : t('إتمام الدفع', 'Pay now')} ↗
          </button>}
          <button onClick={() => compact ? onViewAll?.() : void openOrder(order)} disabled={detailLoading || payingOrderId !== null}>{compact ? t('عرض الطلبات', 'View orders') : detailLoading ? t('جارٍ الفتح…', 'Loading…') : t('التفاصيل', 'Details')} ↗</button></div>
      </article>)}</div>}
  </section>
}
