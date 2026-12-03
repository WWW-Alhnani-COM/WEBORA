# WEBORA — Admin Frontend / Backend Contracts

This document defines the REST interface used by the WEBORA administration frontend. Catalog, CMS, navigation, and store identity resource routes are implemented by the ASP.NET Core backend; remaining resource routes are implemented only where explicitly noted.

## Conventions
- Base URL: `VITE_API_BASE_URL`; API prefix: `/api/v1`.
- All `/admin` routes require an authenticated administrator session.
- Use secure, HttpOnly, SameSite cookies. The frontend sends requests with `credentials: include`; never persist admin credentials or session tokens in localStorage.
- Every request must enforce authorization server-side. Hiding a browser control is not access control.
- List response: `{ "data": [], "meta": { "page": 1, "pageSize": 20, "total": 0 } }`.
- Error response: `{ "code": "VALIDATION_ERROR", "message": "Readable message", "details": {} }`.
- Validate every mutation and write an audit record.

## Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/admin/auth/login` | Authenticate administrator and issue secure session cookie |
| GET | `/api/v1/admin/auth/me` | Return current administrator and permissions |
| POST | `/api/v1/admin/auth/logout` | Revoke current administrator session |

Login request: `{ "email": "admin@example.com", "password": "..." }`. Return an admin object or envelope, e.g. `{ "data": { "id": "...", "name": "...", "email": "...", "roles": ["admin"], "permissions": ["catalog.read"] } }`. Never return password hashes or session secrets.

## Dashboard

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/admin/overview` | Optional aggregate dashboard response |

The current frontend reads total counts from list endpoints using `page=1&pageSize=1` and `meta.total`. Implement `overview` for a single efficient dashboard request if desired.

## Store identity settings

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/admin/settings/store` | Read the singleton store identity record |
| PUT | `/api/v1/admin/settings/store` | Replace the store identity record |

The settings editor must use PUT on the collection endpoint (not POST or PATCH by record ID). Public storefront consumers use `GET /api/v1/content/store-settings`, which returns only the allowlisted public fields.

## Resource endpoints

All list routes accept `page`, `pageSize`, and `search`.

| Resource | GET list | Create | Update | Delete |
|---|---|---|---|---|
| Orders | `/api/v1/admin/orders` | — | — | — |
| Products | `/api/v1/admin/products` | POST same path | PATCH `/:id` | DELETE `/:id` |
| Categories | `/api/v1/admin/categories` | POST same path | PATCH `/:id` | DELETE `/:id` |
| Services | `/api/v1/admin/services` | POST same path | PATCH `/:id` | DELETE `/:id` |
| Quote requests | `/api/v1/admin/service-requests` | — | — | — |
| Customers | `/api/v1/admin/customers` | — | — | — |
| Subscriptions | `/api/v1/admin/subscriptions` | — | — | — |
| Invoices | `/api/v1/admin/invoices` | — | — | — |
| Support tickets | `/api/v1/admin/support-tickets` | — | — | — |
| CMS pages | `/api/v1/admin/content/pages` | POST same path | PATCH `/:id` | DELETE `/:id` |
| Articles | `/api/v1/admin/content/articles` | POST same path | PATCH `/:id` | DELETE `/:id` |
| Promotions / coupons | `/api/v1/admin/promotions` | POST same path | PATCH `/:id` | DELETE `/:id` |
| Hosting plans | `/api/v1/admin/hosting/plans` | POST same path | PATCH `/:id` | DELETE `/:id` |
| Payments | `/api/v1/admin/payments` | — | dedicated state actions only | — |
| Domains | `/api/v1/admin/domains` | — | dedicated registrar actions only | — |
| Banners | `/api/v1/admin/content/banners` | POST same path | PATCH `/:id` | DELETE `/:id` |
| Navigation links | `/api/v1/admin/content/navigation` | POST same path | PATCH `/:id` | DELETE `/:id` |
| Store identity/settings | `/api/v1/admin/settings/store` | GET/PUT | PUT same path | — |
| Roles and permissions | `/api/v1/admin/roles` | — | dedicated permission workflow | — |
| Reports | `/api/v1/admin/reports` | — | — | — |
| Audit log | `/api/v1/admin/audit-logs` | — | — | — |

### Writable fields
- Product: `name`, `slug`, `description`, `price`, `categoryId`, `status`, `featured`.
- Category: `name`, `slug`, `description`, `status`.
- Service: `name`, `slug`, `description`, `startingPrice`, `status`.
- CMS page: `title`, `slug`, `content`, `status`.
- Article: `title`, `slug`, `excerpt`, `content`, `status`.
- Promotion: `code`, `discountType`, `discountValue`, `startsAt`, `endsAt`, `status`.
- Hosting plan: `name`, `slug`, `monthlyPrice`, `annualPrice`, `features`, `status`.
- Banner: `title`, `imageUrl`, `targetUrl`, `position`, `status`.
- Navigation link: `label`, `href`, `position`, `status`.
- Store settings: `storeName`, `tagline`, `supportEmail`, `whatsapp`, `currency`, `locale`.

Responses should include stable `id` values and readable `name` or `title` fields. Validate slug uniqueness server-side.

## Authorization and business rules
- Define roles such as `super_admin`, `catalog_manager`, `sales_manager`, `support_agent`, and `content_editor`, then enforce permissions for every route and mutation.
- Enforce ownership and scope for customers, orders, invoices, and support records.
- Prices, totals, taxes, discounts, invoice/payment/order/subscription states must be calculated and validated by the backend.
- Protect cookie-authenticated mutations against CSRF; validate Origin/Referer as appropriate.
- Rate-limit login and sensitive mutations; rotate/revoke sessions; audit actor, action, resource, timestamp, and request ID.
- Never log passwords, cookies, payment credentials, or cardholder data.
- Use archival/soft-delete rules for financial records. Never permit generic deletion of paid invoices or completed orders.
- Return 401 for missing/expired sessions, 403 for insufficient permissions, 404 for missing records, and 422 for validation failures.

## Frontend behavior
- The interface is served at `/admin` through the existing Vite SPA.
- If `VITE_API_BASE_URL` is absent, show setup guidance instead of mock data.
- If no admin session exists, show the sign-in form.
- Lists show backend records only; empty and failed responses are distinct.
- The current UI supports list/search/pagination and basic CRUD for products, categories, services, hosting plans, promotions, CMS pages, articles, banners, navigation links, and store identity. Orders, payment, domain, subscription, customer, support, role, report, and audit views are read-only until dedicated workflow actions are specified. Financial and workflow state transitions need dedicated backend actions rather than generic CRUD.
