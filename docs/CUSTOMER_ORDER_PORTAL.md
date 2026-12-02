# WEBORA customer order portal

## Customer endpoints

- `GET /api/v1/customer/orders` returns orders associated with the authenticated customer.
- `GET /api/v1/customer/orders/{id}` returns a single order only when it belongs to the authenticated customer.
- Both routes require an authenticated Identity user with the `customer` role. Administrator identities are rejected.

## Ownership contract

An order is visible only when its JSON payload has one of these exact associations:
- `customerId`, `userId`, or `accountId` equal to the signed-in Identity user ID.
- `customerEmail` or `email` equal to the signed-in account email (case-insensitive).
- Nested `customer.id` or `customer.email` with the same matching values.

Future order creation must set `customerId` from the authenticated server-side Identity principal. Never trust a customer ID supplied by the browser. Records without a matching ownership field are intentionally not exposed.

## Customer order response

The API returns a restricted customer-facing projection rather than the raw order JSON. It includes order number, creation date, status, payment status, currency, total, item count, and safe line-item fields. The detail endpoint additionally includes subtotal, discount, customer-facing notes, fulfillment status, and update time.

Supported lifecycle status keys:
- `pending_payment` — بانتظار الدفع
- `payment_review` — الدفع قيد المراجعة
- `paid` — مدفوع
- `in_progress` — قيد التنفيذ
- `completed` — مكتمل
- `cancelled` — ملغي
- `refunded` — مسترد

Unknown or absent statuses are displayed as unspecified/pending. Payment must not be represented as paid without server-side payment verification.

## Scope boundary

This change connects the account portal to existing `orders` records. It does not create orders, checkout sessions, invoices, payment records, downloadable template packages, or fulfillment jobs. Until the order-creation workflow stores a customer association, the customer's order list will correctly remain empty.
