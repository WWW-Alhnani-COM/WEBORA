# WEBORA homepage banner management

The administrator workspace at /admin → المحتوى → بنرات الصفحة الرئيسية manages the storefront banner placements.

## Placement options

- top: directly below the header, intended for compact promotions (recommended 8:1 or 3:1 desktop aspect ratio).
- hero: the main homepage hero (recommended 16:9 or 3:1 desktop aspect ratio).
- inline-after-catalog: after featured templates.
- inline-before-categories: before industry categories.
- inline-before-hosting: before the hosting callout.

Inline banners are recommended at 3:1 desktop aspect ratio.

## Recommended source image sizes

- Desktop 16:9: 2560 × 1440 px (YouTube-cover proportion, adapted for the WEBORA storefront).
- Desktop 3:1: 1920 × 640 px.
- Desktop 8:1: 1920 × 240 px.
- Mobile 3:4: 900 × 1200 px.
- Mobile 9:16: 900 × 1600 px.

These are design/export recommendations, not enforced upload dimensions. The rendered aspect ratio is controlled independently for desktop and mobile.

## Responsive design settings

Each banner can configure desktop and mobile artwork independently, desktop/mobile aspect ratio presets (16:9, 3:1, 8:1, 3:4, 9:16, or custom height), contained/full-width layout, top/bottom spacing, corner radius, image fit and focal position, and text alignment. When no mobile image is supplied, the desktop image is reused with responsive cropping.

Carousel controls include previous/next arrows, slide indicators, autoplay enable/disable, autoplay interval (minimum three seconds), touch swipe, keyboard arrows, pause on hover/focus, an explicit pause/resume control, and reduced-motion handling.

## Banner lifecycle and API

Records remain in PostgreSQL resource content/banners. Existing records without placement settings default to the hero placement; existing imageUrl values remain the desktop image. Public endpoint GET /api/v1/content/banners returns published, non-archived banners within their publication windows, ordered by placement group and position. Existing create/edit/archive and image upload endpoints remain unchanged.

Images are JPG, PNG, or WebP up to 4 MiB per upload and are stored in PostgreSQL. The administrator can upload a dedicated mobile image through the same protected banner-image endpoint.

## Initial defaults

New records default to hero placement, 16:9 desktop, 3:4 mobile, contained layout, rounded corners, and autoplay every seven seconds. Existing legacy slides continue to appear in the hero. No existing banner records are overwritten or deleted by this feature.