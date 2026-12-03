# WEBORA — Backend Integration Contracts

This document describes the backend integration boundary. The product/category catalog endpoints listed below are implemented in the current ASP.NET Core API; other endpoints remain proposed until explicitly implemented.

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
| POST | `/api/v1/auth/register` | Create customer account (implemented) |
| POST | `/api/v1/auth/login` | Authenticate customer and issue secure session cookie (implemented) |
| POST | `/api/v1/auth/logout` | Sign out current identity session (implemented) |
| POST | `/api/v1/auth/refresh` | Refresh session |
| POST | `/api/v1/auth/forgot-password` | Send password reset instructions |
| POST | `/api/v1/auth/reset-password` | Set a new password |
| GET | `/api/v1/auth/me` | Current authenticated customer (implemented) |
| GET/PATCH | `/api/v1/customer/profile` | Read/update customer profile |
| GET | `/api/v1/customer/orders` | Customer orders |
| GET | `/api/v1/customer/downloads` | Entitled digital downloads |
| GET | `/api/v1/customer/invoices` | Customer invoices |
| GET/POST | `/api/v1/customer/support-tickets` | Support requests |

### Customer authentication implementation boundary

- Registration persists an ASP.NET Core Identity user in PostgreSQL, assigns only the `customer` role, stores the display name as an Identity claim, and starts an HttpOnly session.
- Login accepts only identities with the `customer` role. The reserved `webora@admin.com` administrator identity is blocked from public customer registration and login.
- The existing administrator authorization policy still requires the configured administrator email and `super_admin` role; customer identities cannot satisfy it.
- Password policy follows the existing Identity configuration: at least 12 characters, with uppercase, lowercase, digit, and non-alphanumeric character requirements. Failed password attempts use the configured five-attempt/15-minute lockout.
- Email confirmation and email-based password reset are not yet operational; an outbound email provider and confirmation/reset delivery flow must be configured before enabling those journeys.
- Customer and administrator identities currently use the same server-managed Identity cookie scheme, but role and email authorization checks keep customer accounts out of admin routes. Signing in as a customer in the same browser replaces the active identity session.

## Catalog and services

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/catalog/categories` | Published categories (implemented) |
| GET | `/api/v1/catalog/products` | Paginated search/filter of published products (implemented) |
| GET | `/api/v1/catalog/products/:slug` | Published product details by slug (implemented) |
| GET/POST/PATCH/DELETE | `/api/v1/admin/categories` | Admin category management (implemented through the admin resource API) |
| GET/POST/PATCH/DELETE | `/api/v1/admin/products` | Admin product management (implemented through the admin resource API) |
| GET | `/api/v1/services` | Service catalog |
| POST | `/api/v1/service-requests` | Submit a quote request |
| POST | `/api/v1/contact-messages` | Submit a public contact message |

Quote request payload: `{ name, email, serviceId, budget?, details }`.

### Product and category catalog rules

- Products and categories are persisted in PostgreSQL through the existing resource-record store; no sample catalog records are seeded.
- Admin create/update validates required names, unique lowercase URL slugs, positive SAR product prices, a valid category reference, and non-negative whole-number stock quantities.
- Products are returned publicly only when their status is `active` or `published`, their category is also active/published, and the record is not archived.
- Categories are returned publicly only when their status is `active` or `published`.
- Product list responses include the related category name and English category name when supplied.
- Admin forms expose category selection from existing category records, draft/published state, image URL, price, stock quantity, and featured state.
- Image upload/storage is not included in this phase; `imageUrl` is a URL field only.
- The storefront template catalog now reads products/categories from the live API. An empty database therefore displays an empty catalog rather than local demonstration products.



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


## Same-origin storefront and administrator session

- The production API host also serves the compiled React/Vite storefront from ASP.NET Core's `wwwroot`.
- Browser API requests use the same origin as the page (`https://webora-api.onrender.com`); this avoids cross-site cookie restrictions between separate `onrender.com` subdomains.
- The administrator session remains an HttpOnly, Secure, SameSite=Strict cookie. Do not move it into localStorage or expose it to frontend JavaScript.
- The Render API Docker build context is the repository root so the image can build both the root Vite application and the backend project.
- Storefront routes (including `/admin`) fall back to `wwwroot/index.html`; unknown `/api/*` routes return 404 rather than the SPA document.
- The existing static-site service is not deleted by this code change. The consolidated storefront is served at the API host; the previous static-site URL remains a separate deployment until a deliberate redirect or retirement is configured.


## Public contact and quote request endpoints

### POST `/api/v1/contact-messages`

Accepts `name`, `email`, `subject`, and `message`. The API validates the fields and stores the submission in the `contact-messages` resource with initial status `new`.

### POST `/api/v1/service-requests`

Accepts `name`, `email`, `serviceId` (published service slug), optional `budget`, and `details`. The API verifies that the referenced service is currently published and stores the submission in `service-requests` with initial status `new`.

Both endpoints return a created record identifier and do not expose submitted personal data in the response. Administrators can review and update workflow status and internal notes through the admin resource endpoints.


## Checkout and order creation

### POST `/api/v1/checkout` (authenticated customer)

Accepts a customer contact object and cart items. The server verifies the authenticated customer role, validates customer details, resolves every template and hosting plan from published database records, and calculates prices and totals server-side. Client-supplied template prices are not trusted; hosting prices must match the current monthly or annual database price.

A successful request creates an `orders` record with a unique order number, customer identity, normalized line items, `status=pending_payment`, `paymentStatus=not_started`, and `fulfillmentStatus=unfulfilled`. The response returns the order ID, order number, total, currency, and initial states.

This endpoint records the order only. It does not create a payment session, collect money, or mark the order paid. Payment gateway sessions and verified provider webhooks are a separate integration.


## Customer profile

- `GET /api/v1/customer/profile` returns the authenticated customer's name, email, phone, and country.
- `PUT /api/v1/customer/profile` accepts `name`, `phone`, and `country`; the email address remains managed by the authentication account.
- Profile data is stored in the `customer-profiles` resource and scoped by the authenticated Identity user ID.
- The administrator customer listing is sourced from ASP.NET Identity customer accounts and their associated profile records.


## Customer support tickets

- `GET /api/v1/customer/support-tickets` lists tickets belonging to the authenticated customer.
- `POST /api/v1/customer/support-tickets` creates a ticket with `subject`, optional `category`, and initial `message`.
- `GET /api/v1/customer/support-tickets/{id}` returns a ticket only when it belongs to the authenticated customer.
- `POST /api/v1/customer/support-tickets/{id}/messages` appends a customer reply while the ticket is open.
- Administrators use `GET/PATCH /api/v1/admin/support-tickets` to review and update ticket status, priority, and internal notes, and `POST /api/v1/admin/support-tickets/{id}/messages` to reply. Admin replies move the ticket to `waiting_customer`.


## Shared storefront settings

- `GET /api/v1/settings/store` returns the public store name, bilingual taglines, announcement copy, footer description, WhatsApp contact, and locale/currency settings.
- Administrators update settings through `GET/PUT /api/v1/admin/settings/store`.
- Settings are stored as a single `settings/store` PostgreSQL record and are consumed by the storefront header and footer.


## Storefront marketing CMS records

The public `GET /api/v1/content/pages/{slug}` endpoint also serves the `home`, `services`, and `hosting` page copy. Their structured bilingual content is stored in the `content` JSON string of the corresponding `content/pages` records and can be edited through the Pages section in the admin dashboard.


## Customer subscriptions and invoices

- `GET /api/v1/customer/subscriptions` returns subscription records whose `customerId` matches the authenticated customer.
- `GET /api/v1/customer/invoices` returns invoice records whose `customerId` matches the authenticated customer.
- Administrators manage these records through `/api/v1/admin/subscriptions` and `/api/v1/admin/invoices`.
- Payment-provider webhooks are expected to activate paid subscriptions and issue final invoices in the payment integration phase; these endpoints do not themselves collect or confirm payment.


The `contact` CMS page record supplies the bilingual contact-page description, channel information, service/hosting links, form heading, and success message through `GET /api/v1/content/pages/contact`.


## Authentication key persistence

ASP.NET Core Data Protection keys are persisted in PostgreSQL through `Microsoft.AspNetCore.DataProtection.EntityFrameworkCore`, using the `DataProtectionKeys` table and application name `WEBORA`. This keeps cookie-protection keys stable across Render deployments and instances. Cookies issued before the persisted key ring is initialized may require users to sign in again once.


The Data Protection key ring is encrypted with a private PFX certificate held only in Render environment variables. The application requires both certificate environment variables at startup and uses the same certificate across instances and deployments.
