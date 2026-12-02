import { useCallback, useEffect, useState } from 'react'
import { api } from '../../lib/api'

type Notification = { id: string; title?: string; message?: string; isRead?: boolean; createdAt?: string }
type Props = { ar: boolean; t: (arabic: string, english: string) => string }

export function CustomerNotificationsBell({ ar, t }: Props) {
  const [items, setItems] = useState<Notification[]>([])
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const response = await api.get<{ data: Notification[]; meta?: { unread?: number } }>('/api/v1/customer/notifications?page=1&pageSize=10')
      setItems(response.data.data ?? [])
      setUnread(response.data.meta?.unread ?? (response.data.data ?? []).filter(item => !item.isRead).length)
    } catch { setItems([]); setUnread(0) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), 60000)
    return () => window.clearInterval(timer)
  }, [load])
  async function markRead(item: Notification) {
    if (item.isRead) return
    try {
      await api.post('/api/v1/customer/notifications/' + encodeURIComponent(item.id) + '/read', {})
      setItems(current => current.map(row => row.id === item.id ? { ...row, isRead: true } : row))
      setUnread(value => Math.max(0, value - 1))
    } catch { /* the next refresh will reconcile the state */ }
  }
  return <div className="customer-notification" dir={ar ? 'rtl' : 'ltr'}>
    <button className="customer-notification-trigger" type="button" aria-label={t('الإشعارات','Notifications')} aria-expanded={open} onClick={() => { setOpen(value => !value); if (!open) void load() }}>♧{unread > 0 && <span className="customer-notification-count">{unread > 99 ? '99+' : unread}</span>}</button>
    {open && <div className="customer-notification-panel" role="dialog" aria-label={t('إشعارات الحساب','Account notifications')}>
      <div className="customer-notification-head"><span>{t('الإشعارات','Notifications')}</span><small>{unread} {t('غير مقروء','unread')}</small></div>
      {loading && <div className="customer-notification-empty">{t('جارٍ التحميل…','Loading…')}</div>}
      {!loading && items.length === 0 && <div className="customer-notification-empty">{t('لا توجد إشعارات حالياً','No notifications yet')}</div>}
      {!loading && items.map(item => <button key={item.id} className={'customer-notification-item'+(item.isRead?'':' unread')} onClick={() => void markRead(item)}><strong>{item.title ?? t('إشعار جديد','New notification')}</strong><span>{item.message ?? ''}</span>{item.createdAt && <time>{new Date(item.createdAt).toLocaleString(ar?'ar':'en')}</time>}</button>)}
    </div>}
  </div>
}
