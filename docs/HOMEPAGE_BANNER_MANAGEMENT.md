# WEBORA homepage banner management

The homepage hero carousel is managed through the administrator workspace at `/admin` → **المحتوى** → **بنرات الصفحة الرئيسية**.

## Banner lifecycle

Each slide is a record in the existing PostgreSQL `Records` store using resource `content/banners`.

The administrator can:
- Create, edit, and archive slides.
- Publish or pause a slide without deleting it.
- Set the slide position to control carousel order.
- Set optional start and end timestamps. Timestamps are submitted as UTC ISO-8601 values; the public endpoint only returns banners inside the publication window.
- Upload a JPG, PNG, or WebP image (up to 4 MiB). The image bytes are stored in PostgreSQL, not on the container's ephemeral filesystem.
- Manage Arabic and English text independently, including the eyebrow, headline, highlighted line, description, both CTA labels, and the footer note.
- Choose CTA destinations from approved internal storefront routes.

## API

- `GET /api/v1/content/banners` — public list of active/published banners inside their configured time window, ordered by `position`.
- `GET /api/v1/content/banner-images/{id}` — public image bytes for a banner image.
- `POST /api/v1/admin/content/banners` — create a banner (administrator, `content.write`).
- `PATCH /api/v1/admin/content/banners/{id}` — update a banner (administrator, `content.write`).
- `DELETE /api/v1/admin/content/banners/{id}` — archive a banner (administrator, `content.write`).
- `POST /api/v1/admin/content/banner-images` — upload a banner image as multipart form field `file` (administrator, `content.write`).

## Initialization

On the first API startup after this feature is deployed, the three existing homepage slides are inserted as editable active records if no banner records already exist. A separate initialization marker prevents the default slides from being recreated after an administrator removes or archives them.

If all banners are paused, archived, or outside their publication windows, the homepage hero is hidden. It does not silently re-enable an older static slide set.
