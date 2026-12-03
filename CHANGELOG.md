# Unreleased — Template card image and fallback presentation

- Show the uploaded template image as the card preview without the decorative browser frame or text overlay.
- Keep the WEBORA-branded template preview only for templates that do not have an image.
- Preserve the template badge, card details, and existing navigation/cart behavior.

## Unreleased — Advanced responsive banner placements

- Removed the decorative floating WEBORA W artwork from the public hero banner.
- Added independently managed top-under-header, hero, and between-section banner placements.
- Added desktop/mobile aspect-ratio presets, optional separate mobile artwork, custom heights, container width, spacing, corner radius, image fit/position, and content alignment.
- Added configurable arrows, slide indicators, autoplay timing, touch swiping, pause control, and reduced-motion handling.
- Preserved existing banner records by defaulting legacy records to the hero placement and existing image to desktop artwork.
- Added separate mobile image upload in the admin banner editor.

### Validation

- TypeScript/Vite, .NET, Docker, and browser-level checks are pending.

## Unreleased — Database-managed homepage banners and product detail tabs

- Connected the homepage hero carousel to PostgreSQL-backed banner records through the public `GET /api/v1/content/banners` endpoint.
- Added one-time initialization that migrates the three existing homepage slides into editable banner records, preserving the current storefront content.
- Expanded the administrator banner manager to create, edit, publish, pause, reorder, schedule, and archive individual slides.
- Added separate Arabic and English fields for eyebrow text, headline, accent, description, button labels, and footer note; internal CTA destinations are selected from approved storefront routes.
- Added banner image uploads stored in PostgreSQL, with JPG/PNG/WebP signature validation and a 4 MiB upload limit.
- Added publication-window filtering so scheduled banners appear only between their optional start and end timestamps.
- Added an editor preview, banner thumbnails, publication badges, and quick publish/pause actions in the admin list.
- Removed the extra homepage “قالب يستحق أن تبدأ به” product-highlight section; the existing curated template grid remains.
- Restyled product information tabs as a responsive segmented control with a clear selected state and dedicated description/specification panel headings.

### Validation and deployment scope

- No payment, order, catalog, or customer data is changed by this feature.
- Existing homepage slide copy is seeded once into the same database-backed content resource used by the administrator banner manager.
- Frontend and .NET backend CI checks, plus Render deployment and runtime verification, are pending this pull request.

## Unreleased — WEBORA Tailwind v4, product components, and refreshed hero

- Added Tailwind CSS v4 through the Vite plugin while keeping the existing storefront stylesheet in the base layer; the migration does not replace the existing global design system or force a site-wide rewrite.
- Added the shadcn configuration, the ReactFrame registry alias, the `@/` source alias, and the shared `cn` class utility.
- Added WEBORA-local React implementations of the ReactFrame Product Detail and Product Highlight interaction patterns, with Arabic RTL / English LTR support, responsive layouts, accessible controls, and reduced-motion-friendly animation.
- Rebuilt the existing homepage carousel as a responsive WEBORA hero banner, retaining timed slide rotation, manual controls, touch navigation, and reduced-motion handling.
- Connected the highlighted product, product-detail view, and add-to-cart interactions to the live catalog records and the existing cart state.
- Product images remain sourced from the catalog's actual image URL; missing images use a WEBORA fallback. Ratings, reviews, discounts, option sets, and add-ons are not invented or displayed when no corresponding catalog data exists.
- Added `motion`, `clsx`, `tailwind-merge`, Tailwind CSS v4, and the Vite integration to the package manifest. Dependency installation and production-build verification are delegated to the pull-request workflow.

### Validation and source note

- The components are locally authored WEBORA adaptations following the documented ReactFrame component behavior and props; the official registry-generated source was not fetched or executed in this environment.
- GitHub Actions build and Render deployment checks are pending the pull request. No production deployment or merge is claimed by this change.

## Unreleased — Database-backed notifications and reports

- Added administrator notifications stored in PostgreSQL through the existing Records JSONB resource store.
- Automatically creates an administrator notification when a customer account is registered.
- Added a protected notifications feed and an action to mark notifications as read, with audit logging.
- Added a live reports summary endpoint for orders, customers, service requests, subscriptions, invoices, payments, and confirmed payment totals.
- Connected the administration workspace notifications and reports screens to the new API endpoints.
- Reports reflect only records currently stored in the database; they do not fabricate missing order/payment activity.

### Scope and validation

- No outbound email, SMS, push notification provider, or payment gateway was configured.
- Confirmed-payment totals include payment records whose status is paid, succeeded, or confirmed and whose amount/total field is numeric.
- Automated CI and production deployment validation are pending this pull request.

## Unreleased — Customer order account portal

- Added authenticated customer endpoints to list only the signed-in customer's orders and retrieve an individual order's details.
- Enforced customer-role checks and order ownership matching by customerId/userId/accountId or an exact customer email association; unrelated and unlinked orders are never returned.
- Connected the customer account overview and My Orders tab to live PostgreSQL-backed API responses.
- Added order detail views with order number, date, items, quantities, totals, payment state, fulfillment status, and a visual order-progress timeline.
- Added responsive loading, empty, refresh, and error states in Arabic and English.
- Added a documented order ownership contract: future order creation must persist the authenticated customer's Identity user ID in customerId.
- This change does not create orders or implement checkout/payment; orders appear only when existing order records are explicitly associated with the signed-in customer.

### Validation
- GitHub Actions frontend/backend/container checks are expected on the pull request.
- Live API and browser-flow verification remain pending CI and deployment.

## Unreleased — PostgreSQL image uploads and published template catalog

- Added authenticated image upload for product photos using the existing PostgreSQL Records JSONB table; uploads are limited to 4 MB and JPG, PNG, or WebP with signature validation.
- Added immutable public image URLs served from the WEBORA API origin; image bytes remain in PostgreSQL and do not depend on Render's ephemeral filesystem.
- Replaced the product image URL text field in the admin form with a device file picker, upload progress, and a link to the saved image.
- Added a migration that publishes the five approved catalog categories and inserts 50 distinct digital template products (10 per category), each with an English slug, Arabic description, SAR price, stock quantity 9999, published status, and selected featured flags.
- Connected uploaded product image URLs to storefront template cards. The seeded templates intentionally have no fabricated image assets; upload the real image for each product from the admin panel.

### Storage and validation notes

- Image records are stored as base64 JSON values in PostgreSQL's existing Records table; no external image provider or Render disk is required.
- Each uploaded image is limited to 4 MiB. Supported types: JPEG, PNG, WebP.
- The migration preserves existing product/category rows and skips products whose slugs already exist.
- Production migration execution, upload testing, and Render deployment remain pending CI and review.

## Unreleased — Catalog categories and EF Core migration baseline

- Added an EF Core migration baseline compatible with the existing WEBORA Identity and JSONB Records schema.
- Added an idempotent migration that creates the five approved catalog categories as draft records, preserving existing category records with matching slugs.
- Kept the products catalog empty; no template names, prices, images, or inventory were fabricated.
- Kept services empty until the service catalog and its commercial details are approved.
- Added startup migration execution after the existing schema bootstrap so current deployments retain their data while EF begins tracking incremental migrations.

### Migration and validation notes

- Existing Records, Identity users, roles, and audit logs are not intentionally deleted or rewritten by these migrations.
- The five new categories are drafts and are not exposed by public catalog endpoints until published.
- Production database connectivity and migration execution must be verified after deployment; no live database mutation is claimed by this source change.

## Unreleased — Customer registration and authentication

- Implemented PostgreSQL-backed customer registration, sign-in, session restoration, and sign-out using ASP.NET Core Identity.
- Enforced unique email addresses, the existing 12-character password policy, failed-login lockout, and a dedicated customer role.
- Reserved the WEBORA administrator email from public customer registration and customer sign-in; customer identities cannot satisfy administrator authorization policies.
- Preserved the existing administrator role and all existing catalog/business records.
- Updated the customer account form to show safe API validation messages and align its password minimum with the backend policy.

### Scope and validation

- Customer email confirmation and outbound password-reset delivery are not enabled because no email delivery provider is configured.
- Automated backend build/tests and frontend build are required before merge and deployment.
- No customer accounts or sample records were inserted into production by this change.

## Unreleased — Same-origin storefront hosting

- Updated the API container build to compile the React/Vite storefront and publish its assets into ASP.NET Core `wwwroot`.
- Enabled static-file serving and SPA route fallback in the API host while preserving 404 responses for unknown API routes.
- Changed the Render API Docker build context to the repository root so the frontend and backend can be built in one image.
- Configured the API origin as the allowed origin; administrator requests and HttpOnly SameSite=Strict cookies now use a single origin.
- Kept the existing Render static-site service intact; this change does not delete or modify production database records.

### Validation

- GitHub Actions and Render deployment checks are pending.
- After merge and successful deployment, the consolidated storefront will be available at https://webora-api.onrender.com. The previous static-site URL remains separate until a redirect or retirement is explicitly configured.

## Unreleased — Product and category catalog

- Added public category listing and product list/detail endpoints backed by PostgreSQL records.
- Added server-side catalog validation for required names, unique URL slugs, positive SAR prices, valid category references, and non-negative stock quantities.
- Restricted public catalog responses to active/published products and categories; archived and draft records remain private.
- Improved admin product/category forms with status selection, category dropdown, image URL, stock quantity, featured flag, and English category names.
- Connected the storefront template catalog to live API data; no local sample products are displayed when the database is empty.
- Validation: GitHub pull-request CI and Render deployment validation pending.

