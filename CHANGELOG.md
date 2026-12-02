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
