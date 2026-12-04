# Unreleased — Private Supabase template file storage

- Added server-side S3-compatible uploads to the private `webora-private-assets` bucket for ZIP/PDF template deliverables.
- Added administrator upload/list controls to the product editor and customer download links in order details.
- Added ownership and paid-order checks before issuing 10-minute signed download URLs; public bucket access is not enabled.
- Added a 50 MiB upload limit, file-signature validation, SHA-256 metadata, and audit logging.

### Configuration and validation

- Requires `SUPABASE_S3_ENDPOINT`, `SUPABASE_S3_REGION`, `SUPABASE_S3_ACCESS_KEY_ID`, and `SUPABASE_S3_SECRET_ACCESS_KEY` on the Render API service.
- Build and live storage upload/download verification are pending.

# Unreleased — Encrypt persisted authentication keys

- Added a private PFX certificate to the Render service environment and configured ASP.NET Data Protection to encrypt keys before persisting them in PostgreSQL.
- The certificate is loaded from `DATA_PROTECTION_CERTIFICATE_BASE64` and `DATA_PROTECTION_CERTIFICATE_PASSWORD`; neither secret nor certificate material is stored in the repository.
- Application startup now fails explicitly if the required certificate configuration is missing, rather than silently persisting unencrypted key material.

### Validation

- Render deployment and confirmation that the XML encryptor warning is gone are pending.
# Unreleased — Persistent authentication Data Protection keys

- Added the EF Core Data Protection key provider and a PostgreSQL `DataProtectionKeys` table.
- Configured ASP.NET Core to persist the key ring in PostgreSQL with a stable application name (`WEBORA`).
- Upgraded ASP.NET Identity and EF Core Design packages to the current .NET 10 servicing release 10.0.15.
- This prevents future deployments or multiple service instances from generating isolated ephemeral cookie-encryption key rings.

### Operational note

- Existing cookies encrypted by the previous ephemeral key ring cannot be recovered; customers and administrators may need to sign in once after this deployment.
- New sessions will use the persisted key ring across subsequent deployments.
# Unreleased — Contact page CMS

- Migrated the existing contact-page description, channel copy, service/hosting links, form heading, and success message into the shared CMS.
- Updated the Contact page to load its business copy from `content/pages/contact`.
- Reused the configured WhatsApp setting for the contact channel.

### Validation and deployment

- Render migration, build, and contact page verification are pending.
# Unreleased — Mobile navigation and original blog actions

- Added the original Home navigation link to the mobile menu as a database-managed mobile placement, without adding it to the desktop menu.
- Extended navigation admin validation and editor placement options to include mobile links.
- Restored the original distinct call-to-action labels on the three existing blog cards using CMS fields.
- The follow-up migration inserts the missing mobile Home link and fills blog CTA labels only when those fields are absent, preserving administrator edits.

### Validation and deployment

- Render migration, build, and mobile-menu verification are pending.
# Unreleased — Cryptography dependency security patch

- Pin `System.Security.Cryptography.Pkcs` to patched version `9.0.21` to address GitHub security advisories GHSA-846f-f764-76mx (High) and GHSA-2fmv-rv2c-59x7 (Moderate), which affect versions through 9.0.20.
- The dependency is currently transitive through the .NET package graph; the explicit reference ensures NuGet resolves the patched 9.0.x version.

### Validation

- A fresh Render build and NuGet audit are required to confirm the resolved graph no longer reports the advisories.
# Unreleased — Admin roles overview

- Implemented the missing `GET /api/v1/admin/roles` endpoint used by the roles and permissions section.
- The endpoint reads actual ASP.NET Identity roles, member counts, and role permission claims.
- The current sole-administrator model remains read-only; this change does not add role creation or privilege escalation controls.

### Validation and deployment

- Render build and admin UI verification are pending.
# Unreleased — Customer subscriptions and invoices

- Added authenticated customer subscription and invoice listing endpoints scoped to the signed-in customer ID.
- Added admin CRUD fields and validation for subscription lifecycle, billing cycle, plan, price, and invoice number/amount/status.
- Added customer account panels for subscriptions and invoices.
- Existing records are shared between the admin workspace and the customer portal.

### Validation and deployment

- Render build and live record visibility verification are pending.
- Subscription activation from a successful online payment and automatic invoice issuance remain dependent on payment gateway/webhook integration.
# Unreleased — Storefront marketing content CMS

- Seeded the existing homepage, services-page, and hosting-page marketing copy into PostgreSQL CMS records.
- Removed the hardcoded legacy banner fallback; homepage banners now come only from published database records.
- Updated homepage section headings, links, banner note, and hosting CTA copy to load from the CMS.
- Updated services and hosting page headings, descriptions, quote benefits, budget options, domain copy, and disclaimers to load from CMS records.
- Reused the shared store WhatsApp setting in the hosting and legal pages.

### Validation and deployment

- Render build and live storefront verification are pending.
# Unreleased — Shared storefront identity and settings

- Seeded current WEBORA store identity, announcement copy, footer description, WhatsApp contact, currency, and locale into PostgreSQL.
- Added a public store-settings endpoint consumed by the storefront header, announcement strip, footer, and WhatsApp link.
- Fixed the admin settings editor to load the settings object and save it through the existing PUT endpoint instead of generic POST/PATCH requests.
- Expanded bilingual admin settings fields and added server-side validation for store name, WhatsApp number, optional support email, locale, currency, and copy lengths.
- Normalized WhatsApp numbers before persistence.

### Validation and deployment

- Render build and live settings read/write verification are pending.
# Unreleased — Customer support ticket workflow

- Added authenticated customer support ticket creation, listing, detail, and reply endpoints.
- Tickets and conversation messages are stored in PostgreSQL and scoped to the owning customer.
- Customers cannot read or reply to another customer's ticket and cannot reply after a ticket is resolved or closed.
- Added administrator status/priority management, conversation viewing, and reply support with audit logging.
- Replaced the account portal's static WhatsApp-only support panel with an in-site ticket workflow.

### Validation and deployment

- Render build and live customer/admin ticket workflow verification are pending.
- Outbound email, WhatsApp, SMS, and push notifications are not part of this change.
# Unreleased — Customer profile management

- Added authenticated customer profile read/update endpoints backed by PostgreSQL.
- Profile updates validate name, phone, and country and synchronize the customer's display-name claim.
- Updated the customer account portal with a profile editor and save feedback.
- Updated the administrator customer list to read actual ASP.NET Identity customer accounts joined with saved profile details instead of a disconnected generic records collection.

### Validation and deployment

- Render build and live profile read/update verification are pending.
# Unreleased — Order creation and checkout foundation

- Implemented authenticated `POST /api/v1/checkout` to create a persistent order before payment.
- Server-side pricing is authoritative: template prices are read from published product records; hosting prices must match the current monthly or annual plan price.
- Order records include customer ownership, normalized line items, totals, payment state, fulfillment state, and a unique order reference.
- Added admin order status, payment status, fulfillment status, and internal-note controls; partial admin updates now merge with existing JSON payloads to preserve unedited order details.
- Updated checkout to require a customer account and save the order without attempting to open an unavailable payment gateway.
- Updated the customer order portal with labels for the new order and payment states.

### Validation and deployment

- Render build and live order-creation verification are pending.
- Online payment collection, payment sessions, provider webhooks, refunds through a provider, and reconciliation remain outside this phase and are the final gateway integration work.
# Unreleased — Contact messages and service quote requests

- Implemented public POST endpoints for contact messages and custom service quote requests.
- Validate names, email addresses, subjects, message/detail lengths, and selected service availability before storing submissions in PostgreSQL.
- Persist submissions in the shared Records store with initial workflow states and public-submission audit events.
- Added admin list/edit workflows for contact messages and quote requests, including status transitions and internal notes.
- Existing frontend form endpoint paths are now implemented.

### Validation and deployment

- API build and live submission verification are pending deployment.
- This phase does not implement automated email, WhatsApp, SMS, or push notifications.
# Unreleased — Database-managed legal pages and navigation

- Migrated the existing privacy, terms, licences, and refunds pages into PostgreSQL with Arabic and English section content.
- Seeded the existing main-navigation and footer links as editable database records.
- Added a public navigation endpoint and changed desktop navigation, mobile navigation, and footer links to load from PostgreSQL.
- Expanded navigation management with bilingual labels, target route, placement, order, and publication state.
- Added server-side validation for navigation targets, placement, order, unique route/placement pairs, and CMS page/article slugs and bilingual titles.
- The migration inserts only missing page slugs and navigation target/placement pairs and preserves administrator-managed content.

### Validation and deployment

- Migration payload JSON has been syntax-checked; deployment build and production database execution are pending.
- Contact-message and service-quote request persistence are still separate backend work items.
# Unreleased — Database-managed public content

- Migrated the existing About page, FAQ entries, blog page metadata, and three existing blog cards into PostgreSQL records using an idempotent seed migration.
- Added public endpoints for published CMS pages and articles.
- Updated the storefront About, FAQ, and Blog pages to read the shared database content instead of frontend constants.
- Expanded admin page/article editors with bilingual titles, descriptions, excerpts, categories, content, publication state, and ordering.
- Existing matching slugs are preserved; the migration does not overwrite administrator edits.

### Validation and deployment

- Database migration and live storefront verification are pending deployment.
- Legal policy pages, navigation/footer settings, and contact submission remain in the next content phase.
# Unreleased — Database-managed services and hosting plans

- Added an idempotent EF Core migration that seeds the six existing bilingual services and three hosting plans into PostgreSQL Records, keyed by resource and slug.
- Preserved the existing service descriptions, starting prices, hosting prices, billing periods, feature lists, featured-plan selection, and display order.
- Added public read endpoints for published services and hosting plans; the storefront now loads both datasets from PostgreSQL instead of importing frontend hardcoded arrays.
- Expanded the administrator editor with bilingual service and hosting fields, pricing labels, hosting features, featured state, ordering, and publication status.
- Added server-side validation for unique slugs, bilingual names, prices, publication status, and hosting feature arrays.
- The seed migration inserts only missing slugs and intentionally does not overwrite existing administrator-managed records.

### Validation and deployment

- Production database migration execution and live API verification are pending CI and deployment.
- No payment, checkout, subscription activation, or domain registrar integration is included in this phase.

# Unreleased — Full-bleed template card images

- Changed uploaded template images to `object-fit: cover` so they fill the fixed card preview without empty bands.
- Kept the existing card preview dimensions and centered image positioning; edge cropping may occur to preserve the frame ratio.

# Unreleased — Consistent template card image frame

- Restored a fixed preview height for image-backed template cards so all cards retain consistent dimensions.
- Displayed uploaded images centered with `object-fit: contain` to keep the complete image visible without cropping or distortion.
- Kept the image element full-width within the preview frame and retained the existing mobile preview height.

# Unreleased — Full-width responsive template images

- Made template card images span the full preview width with no internal side padding.
- Preserved each image's intrinsic aspect ratio so the complete image remains visible without cropping or distortion.
- Kept the branded fallback preview for templates without an image and preserved badges and card actions.

# Unreleased — Template card image and fallback presentation

- Show the uploaded template image as the card preview without the decorative browser frame or text overlay.
- Keep the WEBORA-branded template preview only for templates that do not have an image.
- Preserve the template badge, card details, and existing navigation/cart behavior.

# Unreleased — Advanced responsive banner placements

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
- Documented catalog endpoint behavior and the current image URL-only limitation.

### Validation

- GitHub pull-request CI and Render deployment validation pending.
- No product or category records were inserted into production.

## Unreleased — Single WEBORA administrator

- Restricted administrator login and every admin API route to the configured `webora@admin.com` account with the `super_admin` role.
- Removed specialist-role permission mappings and the role-management API endpoint.
- Added startup cleanup for legacy specialist roles and any super-admin assignment belonging to a different account; customer/user accounts and business records are retained.
- Added automated tests for the configured administrator identity, wrong-email denial, legacy-role denial, and wildcard administrator permissions.
- Documented the required Render environment configuration and operational boundaries.

### Validation

- Automated backend checks will run on this pull request.
- No production account, password, or database record has been manually changed by this code-editing step.
- Deployment is pending review, CI, and explicit merge approval.

## Unreleased — Admin API authorization hardening

- Enforced permission policies on admin resource read endpoints and write operations.
- Separated catalog-manager, content-editor, support-agent, sales-manager, and super-admin capabilities.
- Restricted store settings, role listing, audit logs, and overview reporting to explicit permissions.
- Added a .NET 10 backend restore/build GitHub Actions workflow.
- Documented the current role matrix and implementation boundaries in `docs/ADMIN_ROLE_PERMISSIONS.md`.

### Validation

- Frontend checks passed on the pull request.
- Backend .NET restore/build validation is running; merge remains blocked pending its result.
- No production deployment has been triggered.

# Changelog

## Unreleased — foundation

- Added a Vite + React + TypeScript application foundation.
- Added a responsive WEBORA storefront landing page with Arabic RTL and English LTR switching.
- Added initial product, custom-services, and hosting sections.
- Added Render static-site Blueprint configuration for the foundation branch.

### Validation

- Source and deployment configuration added.
- Production build has not yet been executed in a clean environment.

## Unreleased — Hero image slot

- Added `public/images/hero/` as the dedicated WEBORA hero image directory.
- Configured the hero to load `webora-hero.webp` from that directory.
- Preserved the existing CSS-generated orbits, W core, labels, and accents as an overlay above the image.
- Kept Arabic RTL and English LTR hero copy aligned independently of the image layer.
- Image asset is intentionally not included yet; add it manually at `public/images/hero/webora-hero.webp`.


## Unreleased — Storefront commerce experience

- Expanded the homepage with a featured template catalog, service highlights, and hosting callout.
- Added searchable and filterable template categories with template detail views.
- Added custom development service pages and a quote-request form (frontend demonstration only).
- Added hosting plan comparison and plan selection into the cart (no hosting provisioning).
- Added customer account preview, cart quantity management, order summary, and demo checkout.
- Added Arabic RTL and English LTR copy across the storefront flows and responsive layouts.
- Preserved the WEBORA hero image path and CSS-generated geometry overlay.

### Scope and validation

- Cart, forms, sign-in preview, and demo order state are client-side only; no customer data is sent to a backend.
- Online payment, real authentication, persistent orders/downloads, subscriptions, and hosting provisioning are not connected.
- Production build and deployment status remain to be verified.


## Unreleased — Global style restoration

- Restored the original global design system, including typography, page structure, navigation, hero, buttons, section layouts, footer, and responsive breakpoints.
- Kept the newer catalog, service, hosting, account, cart, and checkout styles layered after the global stylesheet instead of replacing it.
- Preserved the WEBORA hero image and CSS geometry overlay styles.
- Validation: source-level stylesheet review completed; production build and visual browser verification remain pending.

## Unreleased — Hero and responsive styling correction

- Added explicit positioning, sizing, and layering for the hero image and CSS-generated artwork overlay.
- Prevented the hero section from retaining an oversized minimum height on small screens.
- Validation: checked that every literal JSX class used by the storefront has a matching stylesheet selector except the two hero media classes now added; Render production build will validate on deployment.


## Unreleased — Complete storefront journeys

- Expanded the template catalog with education, travel, and SaaS categories and added AI automation and WhatsApp assistant services.
- Added homepage category discovery links and account navigation tabs for overview, orders, downloads, subscriptions, and support.
- Added monthly/yearly hosting plan selection and a domain-format checker that clearly does not claim live availability.
- Added a clearly labelled demo coupon flow and updated cart/checkout totals.
- Added responsive styling for the new category, billing, domain, coupon, and account components.
- All account, quote, coupon, cart, and checkout interactions remain frontend-only; no real authentication, payment, order persistence, domain registration, or hosting provisioning is claimed.


## Unreleased — Frontend architecture foundation

- Added typed API contracts and a centralized fetch client with configurable base URL, optional bearer-token provider, JSON handling, and normalized API errors.
- Added domain types for digital products, service requests, checkout contacts, customer orders, and subscriptions.
- Added a central route registry and browser-history navigation for storefront pages.
- Added customer-facing About, Contact, FAQ, Blog, Privacy, Terms, Licenses, and Refund information routes with clearly marked legal/content placeholders.
- Persisted the shopping cart locally for continuity between page reloads; no credentials or payment details are stored.
- Added a safe browser-storage utility and root environment example for future API configuration.
- Configured the Render static site to rewrite application routes to the SPA entry point.
- Added architecture and integration notes below.

### Validation and integration boundary

- API base URL remains unset; no backend endpoints, authentication provider, payment gateway, domain registrar, or hosting provider is connected.
- Existing catalog and plan content remains frontend presentation data pending migration to API-backed repositories.
- Browser routing, storage, and build validation must be verified by the pull-request build and deployed preview.


## Unreleased — Frontend architecture hardening

- Corrected trailing-slash normalization for browser routes and API base URLs.
- Added direct, shareable template detail paths and restored template selection on browser navigation.
- Hardened API response parsing and FormData handling for browser and non-browser test environments.
- Versioned local cart storage with a safe one-time migration path for existing prototype data.
- Added a centralized proposed API endpoint map and reusable loading/error/empty state component.
- These endpoint paths are frontend contracts only; they do not imply that backend routes exist or are connected.


## Unreleased — Frontend module separation

- Moved storefront template, category, service, and hosting-plan definitions into `src/data/catalog.ts`.
- Moved cart and template view models into shared TypeScript contracts.
- Kept page presentation data separate from the API client so it can be replaced by API-backed repositories later.

- Extracted catalog presentation data and shared storefront types into dedicated modules.
- Added a pull-request build workflow that installs dependencies and runs the TypeScript/Vite production build.


## Unreleased — Independent storefront pages and reusable components

- Extracted the home, template catalog, services/quote, hosting, cart, checkout, customer account, and informational content screens into dedicated page modules under `src/pages/`.
- Added a shared storefront state context so page modules consume the same navigation, locale, cart, and interaction state without duplicating application state.
- Extracted the template product card into a reusable catalog component under `src/components/catalog/`.
- Kept the existing Arabic RTL / English LTR behavior, route handling, local cart persistence, and demo-only checkout boundaries.
- No backend, payment gateway, authentication provider, domain registrar, or hosting provisioning was connected by this refactor.


## Unreleased — Premium mobile and customer experience

- Added an accessible mobile hamburger navigation with an animated drawer, backdrop, locale switch, and direct links to storefront and customer destinations.
- Reworked the homepage hero into a touch-enabled carousel with timed transitions, previous/next controls, slide indicators, and responsive layout.
- Rebuilt the customer sign-in and account workspace with a dedicated authentication layout, customer sidebar, overview metrics, orders, downloads, subscriptions, and support sections.
- Removed preview/demo wording from customer-facing account screens and replaced it with concise storefront language and meaningful empty states.
- Kept authentication and customer records unconnected pending the future backend/API integration; no live account or order data is fabricated.

### Validation
- Source changes committed to a dedicated feature branch.
- TypeScript and production build validation pending the pull-request workflow.


## Unreleased — Homepage build fix

- Replaced the accidentally embedded literal `\\n` sequence in the homepage carousel effect with a valid line break.
- Restored the intended reduced-motion guard followed by the carousel interval setup and cleanup.
- Validation: TypeScript and Vite production build are being run through the repository pull-request workflow.


## Unreleased — Responsive customer account layout

- Refined the complete customer account experience for narrow phones, larger phones, tablets, laptops, and desktop widths.
- Added tablet layout transitions, horizontally scrollable account navigation, and responsive sign-in panel stacking.
- Hardened account content against long email addresses, wrapping text, constrained controls, and narrow viewport overflow.
- Improved small-screen spacing and card layouts while preserving Arabic RTL, English LTR, and the existing visual identity.
- Added reduced-motion handling for account-page transitions and animations.
- Validation: GitHub pull-request workflow will run the TypeScript and production build; viewport-level visual verification remains to be performed after deployment.


## Unreleased — Frontend completion and hosted checkout readiness

- Replaced customer-facing demo checkout with a provider-neutral hosted checkout session flow; the browser never collects card numbers or CVV.
- Added a typed payment-provider adapter, checkout-session request/response contracts, HTTPS redirect validation, and server-verified payment-return status handling.
- Added real API-backed quote requests, contact/support submissions, customer registration, login, password-reset requests, and session restoration states.
- Expanded About, Contact, FAQ, Blog, Privacy, Terms, Licences, and Refund pages with bilingual content and navigable calls to action.
- Added a dedicated 404 page for unknown routes and improved cancelled-checkout feedback.
- Removed the hard-coded demonstration coupon so the cart does not display an unverified discount.
- Added loading, success, error, empty-cart, and payment-status feedback states across key customer journeys.
- Added responsive styling for legal documents, contact forms, editorial cards, checkout feedback, and payment result states.
- Added `docs/BACKEND_CONTRACTS.md` covering customer identity, catalog, service requests, hosting, checkout, hosted payments, CMS, security, and webhook requirements.
- Payment credentials, provider SDKs, order totals, and payment confirmation remain backend responsibilities. No card data is collected in the storefront.

### Validation
- GitHub pull-request workflow and production build pending.
- Manual viewport and browser-flow verification pending CI/deployment availability.


## Unreleased — WEBORA administration frontend

- Added a dedicated responsive administration workspace at `/admin`, separated from the public storefront.
- Added administrator sign-in, session restoration, and sign-out using server-managed cookies.
- Added dashboard metrics and management screens for orders, products, categories, services, hosting plans, coupons/promotions, payments, domains, quote requests, customers, subscriptions, invoices, support tickets, CMS pages, articles, banners, navigation, reports, roles, audit logs, and store identity.
- Added API-backed search, pagination, and create/edit/delete interactions for products, categories, services, hosting plans, promotions, pages, articles, banners, navigation links, and store identity, with loading, empty, success, and error states.
- Added admin endpoint constants and a backend hand-off contract covering authentication, authorization, resource APIs, validation, and audit requirements.
- The interface never fabricates business records or dashboard metrics; it displays server responses only.

### Validation and integration boundary

- Admin endpoints are frontend contracts and must be implemented by the backend before live administration can operate.
- Configure `VITE_API_BASE_URL` in Render before using the admin workspace.
- Build validation and browser-level responsive verification are pending the pull-request workflow and preview deployment.


## Unreleased — ASP.NET Core backend foundation

- Added a .NET 9 ASP.NET Core API project with PostgreSQL/EF Core and ASP.NET Core Identity.
- Added secure administrator cookie sign-in/out, role-gated admin routes, login lockout, explicit CORS configuration, and Origin validation.
- Added contract-based admin list endpoints, editable resource endpoints, store settings, live database aggregates, roles, audit log reads, and audit writes.
- Added Docker deployment files and environment-variable setup documentation. No credentials or sample business records are committed.
- The current generic JSONB store is a foundation only; commerce workflows, domain-specific validation, per-permission authorization, and payment integrations remain outstanding.
- Validation: source reviewed; a local .NET build could not be run because the current execution environment does not have the .NET SDK installed.

## Unreleased — Database readiness health endpoint

- Kept `/health` as the lightweight API liveness endpoint.
- Added `/health/ready` to verify that the API can establish a connection to PostgreSQL.
- Returns HTTP 200 with `status: ready` and `database: connected` when the database is reachable.
- Returns HTTP 503 with a generic unhealthy response when the database cannot be reached; internal exception details are logged server-side and are not exposed to clients.
- Validation: source-level review completed; build and live endpoint verification are pending deployment.


## Unreleased — One-time administrator password recovery

- Added an anonymous recovery endpoint that remains disabled unless `ADMIN_PASSWORD_RECOVERY_TOKEN` is configured with at least 32 characters.
- Requires the recovery secret in a dedicated request header, compares it in constant time, and only permits recovery of the existing `super_admin` account.
- Uses ASP.NET Core Identity password-reset tokens and the configured password policy; never stores or logs the new password or recovery secret.
- Persists one-time token consumption in the administrator's Identity token store and returns a generic response.
- Added operator instructions for configuring a temporary Render secret, performing the reset, and immediately removing the secret.
- Validation: source review completed; .NET build and live recovery/login tests remain pending deployment and operator configuration.


## Unreleased — Mobile administrator password recovery

- Added a standalone, responsive Arabic recovery page at `/admin-recovery/` so administrators can submit the one-time recovery request from a phone browser without a terminal.
- The page sends the recovery token only in the required HTTPS request header and sends the new password in the JSON body; it does not write either value to browser storage or the URL.
- Clears both sensitive fields after each attempt and provides status-specific guidance for invalid, disabled, already-used, and password-policy responses.
- Kept the new password out of public source files; the administrator enters it directly on the recovery page.
- Validation: source-level review completed; the Render preview build and browser-based recovery flow remain pending the pull-request checks and deployment.
