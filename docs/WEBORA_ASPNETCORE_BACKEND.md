# WEBORA ASP.NET Core Backend — Implementation Notes

## Approved stack
ASP.NET Core Web API (.NET 10 LTS), C#, Entity Framework Core, Npgsql, PostgreSQL, ASP.NET Core Identity.

## Security and configuration
- Admin sessions use secure, HttpOnly, SameSite=Strict cookies.
- Administrator bootstrap is environment-driven; no hard-coded account or password.
- Login lockout is enabled after repeated failed attempts.
- Cross-origin credentialed requests are limited to explicit CORS origins.
- Mutation requests reject a supplied Origin header that is not in the allowlist.
- Mutations write audit log records.
- No sample users or demo business data are created.
- Health endpoint: `/health`.

## Contract coverage
Implements admin authentication, list endpoints for the admin resource paths, generic CRUD for resources marked editable in `ADMIN_BACKEND_CONTRACTS.md`, store settings, and aggregate overview counts. The generic JSONB repository intentionally avoids fabricating business-specific semantics.

## Not yet production-complete
Dedicated domain models and workflows remain required for checkout, products/pricing validation, order lifecycle, payment-provider integration/webhooks, subscriptions, invoice accounting, file delivery, customer authorization/ownership, support workflows, role management, reports, and registrar actions. The current role permission catalogue is exposed to the admin session; per-resource policy enforcement and UI-compatible record projections need further hardening before production launch.

## Deployment prerequisite
A PostgreSQL database and a public backend service must be provisioned in Render. Only after the backend URL is live should the frontend's `VITE_API_BASE_URL` be set to that exact origin and the static site redeployed.
