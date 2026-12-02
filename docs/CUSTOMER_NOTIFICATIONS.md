# WEBORA customer notifications

## Customer inbox
- `GET /api/v1/customer/notifications?page=1&pageSize=10` returns only notification records owned by the authenticated customer, plus `meta.unread`.
- `POST /api/v1/customer/notifications/{id}/read` marks one owned notification as read. A notification belonging to another account returns 404.
- Customer notification records use the existing PostgreSQL `Records` JSONB resource `customer-notifications`, with `customerId`, `title`, `message`, `type`, `isRead`, and `createdAt`.

## Admin broadcast
- `POST /api/v1/admin/notifications/broadcast` accepts `{ "title": "...", "message": "..." }`.
- The endpoint requires `support.write`, validates title (1–120 characters) and message (1–2000 characters), and creates a separate in-site notification for each registered customer-role account.
- The response returns the number of customer accounts targeted. The operation is recorded in the audit log.
- Broadcast notifications are in-site only. No email, SMS, WhatsApp, or push delivery is performed.

## Storefront
- The notification bell is shown to authenticated customers in the storefront header, displays the unread count, refreshes every 60 seconds, and marks a notification as read when selected.
- The desktop navigation adds a Home link for signed-in customers.
