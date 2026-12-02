# WEBORA — Backend Integration Contracts

This document is the implementation hand-off for the future backend. All paths below are proposed REST contracts; the frontend does not imply that these services are already deployed.

## General conventions

- Base URL: `VITE_API_BASE_URL`.
- API prefix: `/api/v1`.
- JSON request/response bodies; use `multipart/form-data` only for file uploads.
- Customer authentication should use secure, HttpOnly, SameSite cookies. Do not persist access tokens or passwords in localStorage.
- Return consistent errors: `{ "code": "VALIDATION_ERROR", "message": "...", "details": {} }`.
- Money values must be calculated and validated server-side in SAR. Never trust browser-supplied prices, discounts, totals, or order status.
- Paginated lists should return `{ "data": [], "meta": { "page": 1, "pageSize": 20, "total": 0 } }`.

## Identity and customer

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/auth/register` | Create customer account |
| POST | `/api/v1/auth/login` | Authenticate and issue secure session cookie |
| POST | `/api/v1/auth/logout` | Revoke current session |
| POST | `/api/v1/auth/refresh` | Refresh session |
| POST | `/api/v1/auth/forgot-password` | Send password reset instructions |
| POST | `/api/v1/auth/reset-password` | Set a new password |
| GET | `/api/v1/auth/me` | Current authenticated customer |
| GET/PATCH | `/api/v1/customer/profile` | Read/update customer profile |
| GET | `/api/v1/customer/orders` | Customer orders |
| GET | `/api/v1/customer/downloads` | Entitled digital downloads |
| GET | `/api/v1/customer/invoices` | Customer invoices |
| GET/POST | `/api/v1/customer/support-tickets` | Support requests |

## Catalog and services

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/catalog/categories` | Published categories |
| GET | `/api/v1/catalog/products` | Search/filter published templates |
| GET | `/api/v1/catalog/products/:slug` | Product details |
| GET | `/api/v1/services` | Service catalog |
| POST | `/api/v1/service-requests` | Submit a quote request |
| POST | `/api/v1/contact-messages` | Submit a public contact message |

Quote request payload: `{ name, email, serviceId, budget?, details }`.

## Hosting and domains

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/hosting/plans` | Available plans |
| GET | `/api/v1/customer/subscriptions` | Customer subscriptions |
| POST | `/api/v1/domains/availability` | Registrar-backed domain availability check |

## Cart, orders, and hosted payments

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/checkout` | Validate cart and create pending order |
| POST | `/api/v1/payments/checkout-sessions` | Create a provider-hosted checkout session |
| GET | `/api/v1/payments/:paymentId` | Retrieve payment status |

### Hosted checkout request

```json
{
  "customer": {
    "fullName": "Customer Name",
    "email": "customer@example.com",
    "phone": "+966500000000",
    "country": "SA",
    "notes": ""
  },
  "items": [
    { "id": "storefront", "name": "Template", "price": 249, "qty": 1, "kind": "template" }
  ],
  "currency": "SAR",
  "successUrl": "https://store.example/checkout?payment=return&session_id={SESSION_ID}",
  "cancelUrl": "https://store.example/cart?payment=cancelled",
  "locale": "ar"
}
```

### Hosted checkout response

```json
{
  "sessionId": "provider-session-reference",
  "checkoutUrl": "https://provider.example/hosted-checkout/..."
}
```

The backend must replace the literal `{SESSION_ID}` token in the supplied success URL with its opaque payment/session reference. The frontend then requests payment status from `GET /api/v1/payments/:paymentId` and displays only the server-verified result.

The backend must:
1. Re-fetch product/plan prices from its trusted catalog and recalculate totals.
2. Create an order in a pending state and a payment attempt with an idempotency key.
3. Create the hosted checkout session using server-only credentials.
4. Return only the HTTPS hosted checkout URL and opaque session reference.
5. Verify provider webhooks (signature, event idempotency, amount, currency, order reference).
6. Mark an order paid only after a verified provider event or server-side status confirmation.
7. Never accept card numbers, CVV, API secrets, or provider signatures from this frontend.
8. Return a status payload such as `{ "status": "paid" | "pending" | "failed" }` only after checking the authoritative order/payment state.

The frontend adapter lives in `src/lib/payments/checkout.ts` and implements `HostedPaymentProvider`. Provider-specific SDKs and secrets belong in the backend, not the browser.

## Content and legal pages

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/content/pages` | CMS-managed static pages |
| GET | `/api/v1/content/articles` | Published blog articles |

## Operational requirements

- Rate-limit authentication, quote requests, domain lookups, checkout-session creation, and support forms.
- Validate and normalize email/phone input on the server.
- Add CSRF protection when cookie-authenticated mutations are cross-site.
- Log request IDs and payment state transitions without logging secrets or cardholder data.
- Use explicit order/payment states and audit trails.
- Configure CORS, CSP, HSTS, secure cookies, and webhook retry handling.
- Keep legal policy text, business identity, tax details, and refund timelines configurable and approved before launch.
