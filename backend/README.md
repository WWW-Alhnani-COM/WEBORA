# WEBORA ASP.NET Core API

Backend foundation for the WEBORA integration contracts.

## Runtime
- .NET 10 LTS / ASP.NET Core Minimal API
- PostgreSQL through EF Core + Npgsql
- ASP.NET Core Identity with secure HttpOnly authentication cookies
- JSON REST API under `/api/v1`

## Required environment
- `DATABASE_URL` — PostgreSQL connection string (Render internal connection string recommended).
- `BOOTSTRAP_ADMIN_EMAIL` — initial administrator email.
- `BOOTSTRAP_ADMIN_PASSWORD` — initial password (12+ characters with upper/lowercase, digit and symbol).
- `CORS_ORIGINS` — comma-separated exact storefront origins, e.g. `https://webora-storefront.onrender.com`.

Do not commit secrets. Set bootstrap credentials as Render environment variables before the first start. The bootstrap administrator is created only when both variables are supplied.

## Endpoints
- `/health` health check
- `/api/v1/admin/auth/login`, `me`, `logout`
- Admin resource list endpoints and CRUD for contract-approved editable resources.
- Store settings GET/PUT and database-backed overview aggregates.

## Important implementation boundary
The generic JSONB record store is an integration foundation, not a finalized commerce domain model. Orders, invoices, payment records, subscriptions, customer ownership, product pricing, checkout, payment-provider webhooks, and public storefront endpoints require dedicated domain entities and workflows before production commerce is enabled. No payment provider is configured and no demo records are seeded.

## Deployment
Deploy this directory as a Docker web service with Dockerfile path `backend/Webora.Api/Dockerfile` and Docker context `backend/Webora.Api`. Configure PostgreSQL and environment variables in Render.
