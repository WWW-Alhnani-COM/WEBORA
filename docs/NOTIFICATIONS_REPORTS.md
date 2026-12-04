# WEBORA notifications and reports

## Notifications

- Storage: existing PostgreSQL `Records` table, resource key `notifications`, JSONB payload.
- An administrator notification is created when a customer successfully registers.
- Admin feed: `GET /api/v1/admin/notifications?page=1&pageSize=20`.
- Mark as read: `POST /api/v1/admin/notifications/{id}/read`.
- Access requires the existing `support.read` administrator permission.
- This implementation is an in-dashboard notification feed. It does not send email, SMS, or push notifications.

## Reports

- Endpoint: `GET /api/v1/admin/reports/summary`.
- Access requires `reports.read`.
- Returns database-backed counts for orders, customers, service requests, subscriptions, invoices, and payments.
- Confirmed payment total includes payment records with status `paid`, `succeeded`, or `confirmed`, using a numeric `amount` or `total` field.
- The endpoint reports only records that exist in PostgreSQL. It does not imply that checkout, order creation, invoices, or payment processing are fully implemented.

## Data model

Both features use the current generic `Records` JSONB store and do not introduce normalized relational tables. Notifications are retained as records and marked read by updating their JSON payload.
