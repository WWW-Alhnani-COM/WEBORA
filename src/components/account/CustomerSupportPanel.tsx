import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import './customer-support.css'

type SupportMessage = { sender: string; message: string; createdAt: string }
type SupportTicket = {
  id: string
  subject: string
  category: string
  status: string
  priority: string
  createdAt: string
  messages: SupportMessage[]
}
type Props = { ar: boolean; t: (arabic: string, english: string) => string }

const statusLabel = (status: string, ar: boolean) => ({
  open: ar ? 'مفتوحة' : 'Open',
  in_progress: ar ? 'قيد المعالجة' : 'In progress',
  waiting_customer: ar ? 'بانتظار ردك' : 'Waiting for you',
  resolved: ar ? 'تم الحل' : 'Resolved',
  closed: ar ? 'مغلقة' : 'Closed',
}[status] ?? status)

export function CustomerSupportPanel({ ar, t }: Props) {
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [selected, setSelected] = useState<SupportTicket | null>(null)
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState('general')
  const [message, setMessage] = useState('')
  const [reply, setReply] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadTickets = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get<{ data: SupportTicket[] }>('/api/v1/customer/support-tickets')
      setTickets(response.data.data ?? [])
    } catch {
      setError(t('تعذر تحميل تذاكر الدعم.','Could not load support tickets.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadTickets() }, [])

  const createTicket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await api.post<{ data: { id: string } }>('/api/v1/customer/support-tickets', { subject, category, message })
      const detail = await api.get<{ data: SupportTicket }>('/api/v1/customer/support-tickets/' + encodeURIComponent(response.data.data.id))
      setSelected(detail.data.data)
      setSubject('')
      setMessage('')
      await loadTickets()
      setNotice(t('تم إنشاء تذكرة الدعم.','Your support ticket has been created.'))
    } catch {
      setError(t('تعذر إنشاء التذكرة. تحقق من البيانات وحاول مرة أخرى.','Could not create the ticket. Review the details and try again.'))
    } finally {
      setSaving(false)
    }
  }

  const sendReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected || !reply.trim() || saving) return
    setSaving(true)
    setError('')
    try {
      const response = await api.post<{ data: SupportTicket }>(
        '/api/v1/customer/support-tickets/' + encodeURIComponent(selected.id) + '/messages',
        { message: reply },
      )
      setSelected(response.data.data)
      setReply('')
      await loadTickets()
    } catch {
      setError(t('تعذر إرسال الرد. قد تكون التذكرة مغلقة.','Could not send your reply. The ticket may be closed.'))
    } finally {
      setSaving(false)
    }
  }

  return <div className="account-content-card customer-support-panel">
    <div className="account-card-heading"><div><h3>{t('الدعم والمساعدة','Support')}</h3><p>{t('افتح تذكرة وتابع الردود من حسابك.','Open a ticket and follow replies from your account.')}</p></div></div>
    {error && <p className="form-feedback form-feedback-error" role="alert">{error}</p>}
    {notice && <p className="form-feedback form-feedback-success" role="status">{notice}</p>}
    {selected ? <div className="support-ticket-detail">
      <button type="button" className="text-link" onClick={() => setSelected(null)}>← {t('العودة إلى التذاكر','Back to tickets')}</button>
      <div className="support-ticket-heading"><div><small>#{selected.id.slice(0, 8)}</small><h4>{selected.subject}</h4></div><span>{statusLabel(selected.status, ar)}</span></div>
      <div className="support-ticket-messages">{(selected.messages ?? []).map((item, index) => <article className={item.sender === 'customer' ? 'support-message is-customer' : 'support-message'} key={index}><small>{item.sender === 'customer' ? t('أنت','You') : t('فريق الدعم','Support team')}</small><p>{item.message}</p><time>{new Intl.DateTimeFormat(ar ? 'ar-SA' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.createdAt))}</time></article>)}</div>
      {selected.status !== 'closed' && selected.status !== 'resolved' && <form className="quote-form support-reply-form" onSubmit={sendReply}><label>{t('اكتب ردك','Your reply')}<textarea required minLength={2} maxLength={4000} rows={3} value={reply} onChange={event => setReply(event.target.value)}/></label><button className="button button-dark" disabled={saving}>{saving ? t('جارٍ الإرسال…','Sending…') : t('إرسال الرد','Send reply')} ↗</button></form>}
    </div> : <>
      <div className="support-ticket-list">
        {loading ? <div className="account-empty">{t('جارٍ تحميل التذاكر…','Loading tickets…')}</div> : tickets.length === 0 ? <div className="account-empty"><span className="account-empty-icon">?</span><h4>{t('لا توجد تذاكر دعم','No support tickets')}</h4><p>{t('يمكنك إنشاء تذكرة جديدة من النموذج أدناه.','Create a new ticket using the form below.')}</p></div> : tickets.map(ticket => <button type="button" className="support-ticket-row" key={ticket.id} onClick={() => setSelected(ticket)}><span><strong>{ticket.subject}</strong><small>{new Intl.DateTimeFormat(ar ? 'ar-SA' : 'en-US', { dateStyle: 'medium' }).format(new Date(ticket.createdAt))}</small></span><b>{statusLabel(ticket.status, ar)}</b></button>)}
      </div>
      <form className="quote-form support-create-form" onSubmit={createTicket}>
        <h4>{t('إنشاء تذكرة جديدة','Create a new ticket')}</h4>
        <label>{t('عنوان التذكرة','Subject')}<input required minLength={4} maxLength={160} value={subject} onChange={event => setSubject(event.target.value)}/></label>
        <label>{t('التصنيف','Category')}<select value={category} onChange={event => setCategory(event.target.value)}><option value="general">{t('استفسار عام','General inquiry')}</option><option value="order">{t('طلب أو فاتورة','Order or invoice')}</option><option value="technical">{t('مشكلة تقنية','Technical issue')}</option><option value="hosting">{t('الاستضافة والنطاقات','Hosting and domains')}</option></select></label>
        <label className="wide-field">{t('تفاصيل المشكلة أو الاستفسار','Details')}<textarea required minLength={10} maxLength={4000} rows={4} value={message} onChange={event => setMessage(event.target.value)}/></label>
        <button className="button button-dark wide-field" disabled={saving}>{saving ? t('جارٍ إنشاء التذكرة…','Creating ticket…') : t('إرسال التذكرة','Submit ticket')} ↗</button>
      </form>
    </>}
  </div>
}
