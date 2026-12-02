# WEBORA | ويبورا

**WEBORA** is a digital commerce platform for ready-made website templates, custom digital services, and hosting solutions.

> Your Digital World, Designed Better.

## Business scope

WEBORA brings together three complementary offerings:

1. **Digital products** — ready-made website templates and UI designs, including HTML/CSS, React, and Next.js templates, storefronts, and admin dashboards.
2. **Custom services** — website and e-commerce development, web systems, and application development on request.
3. **Hosting and subscriptions** — hosting plans, domains, SSL, professional email, maintenance, and backups.

The store must support both ready-made digital products and custom services, alongside hosting subscriptions.

## Experience and design direction

- Premium, minimal, light interface with a white foundation, dark typography and controls, and restrained neutral surfaces.
- Responsive layouts for desktop, tablet, and mobile.
- Arabic with right-to-left (RTL) layout and English with left-to-right (LTR) layout.
- Arabic typography: [IBM Plex Sans Arabic](https://fonts.google.com/specimen/IBM+Plex+Sans+Arabic).
- English typography: [Inter](https://fonts.google.com/specimen/Inter).
- Visual and structural references:
  - [Brooklyn — storefront structure and experience](https://brooklyn.mwwared.com/)
  - PORTO reference image supplied during project planning — visual identity direction only.

The WEBORA name, Arabic name (ويبورا), logo, and brand settings should be configurable through store settings rather than hard-coded into page components.

## Planned storefront areas

- Home page, product and service categories, search, and content pages.
- Template catalog, template details, live previews, downloads, and license information.
- Service catalog, service details, and custom service requests or quotations.
- Hosting plans, plan comparison, domain search, and subscription management.
- Customer accounts, orders, invoices, downloads, subscriptions, and support tickets.
- About, contact, FAQ, blog/news, privacy, terms, licenses, payment, and refund information.
- Cart and checkout experience.

## Planned administration areas

- Digital products and template catalog.
- Services and service requests.
- Hosting plans and customer subscriptions.
- Customers, orders, and payment records.
- Coupons and promotions.
- Store pages, content, navigation, and banners.
- Blog/news and support tickets.
- Branding, language, typography, and contact settings.
- Reports, roles, and permissions.

## Contact

- WhatsApp: [+966 50 310 4101](https://wa.me/966503104101)

## Project status

This repository has been initialized. The sections above describe the approved product scope and design direction; they do not imply that the application features have already been implemented.

Implementation details, architecture, setup instructions, and validation steps will be documented as the project is built.

## Contribution workflow

- Create a dedicated branch for each task.
- Make task-related commits on that branch; do not commit feature work directly to `main`.
- Open a pull request targeting `main`, documenting changes and validation.
- Merge pull requests only after explicit authorization.


## Frontend architecture and backend integration

The frontend uses a centralized API boundary at `src/lib/api/`:

- Configure `VITE_API_BASE_URL` when the backend is available.
- Use the exported `api` client for typed GET, POST, PUT, PATCH, and DELETE requests.
- Use `configureAccessTokenProvider` to connect the future authentication/session layer without coupling page components to token storage.
- API failures are normalized through `ApiError`, including HTTP status and optional server error codes.
- Shared domain contracts live in `src/types/domain.ts`.
- Storefront route paths are centralized in `src/config/routes.ts`.

The cart is stored in browser local storage for prototype continuity only. Do not store passwords, payment data, or long-lived authentication secrets in this storage helper.

### Current frontend-only boundaries

The API base URL is intentionally blank until a backend is designed. Authentication, quote submission, payment, order creation, downloadable files, subscription provisioning, domain availability/registration, and hosting activation are not live integrations. Catalog and plan definitions remain local presentation data until API repositories are introduced.

### Local development

1. Copy `.env.example` to `.env.local`.
2. Leave `VITE_API_BASE_URL` empty while the backend is not available.
3. Run `npm install` and `npm run dev`.
4. Run `npm run build` before submitting changes.


## Frontend module map

- `src/App.tsx` owns application-level state, navigation, and the shared storefront shell.
- `src/pages/` contains independent home, templates, services, hosting, cart, checkout, account, and informational content page components.
- `src/state/StorefrontContext.tsx` exposes shared storefront state and actions to page modules.
- `src/components/catalog/TemplateCard.tsx` is the reusable template product card.
- `src/data/catalog.ts` contains presentation-only catalog, service, and hosting-plan definitions.
- `src/types/` contains shared domain and storefront contracts.
- `src/config/routes.ts` owns canonical page paths and template detail URL parsing.
- `src/lib/api/` contains the typed API client and proposed versioned endpoint map.
- `src/components/feedback/AsyncState.tsx` provides reusable loading, error, and empty states for API-backed screens.
- `src/lib/storage.ts` persists non-sensitive prototype state using versioned local storage envelopes.

The endpoint map is a proposed frontend/backend contract. Confirm and version the API specification before implementing backend routes.
