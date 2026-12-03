# WEBORA private template storage

Template ZIP/PDF files are stored in the private Supabase Storage bucket \`webora-private-assets\` through its S3-compatible endpoint.

## Render environment

Configure these variables on the \`webora-api\` service. Never expose them to Vite or the browser:

- \`SUPABASE_S3_ENDPOINT\`: the S3 endpoint copied from Supabase Storage settings (normally the direct \`*.storage.supabase.co/storage/v1/s3\` hostname).
- \`SUPABASE_S3_REGION\`: the region copied from the same S3 settings.
- \`SUPABASE_S3_ACCESS_KEY_ID\`: S3 access key ID.
- \`SUPABASE_S3_SECRET_ACCESS_KEY\`: S3 secret access key.

The bucket name is configured in the API as \`webora-private-assets\`. S3 access keys bypass Storage RLS and have broad project storage access; keep them server-side and rotate them if exposed.

## Workflow

1. An administrator edits an existing product and uploads a ZIP or PDF file in the template files panel.
2. The API checks the product, file size (50 MiB maximum), and file signature before uploading to \`templates/{productId}/{guid}/{filename}\`.
3. File metadata (product ID, slug, filename, content type, size, SHA-256 and private object path) is stored in the existing PostgreSQL \`Records\` table under resource \`template-files\`.
4. A customer can request downloads for an order only when the authenticated account owns that order and \`paymentStatus\` is exactly \`paid\`. The order must contain the purchased template slug.
5. The API returns signed GET URLs that expire after 10 minutes. No public bucket or permanent object URL is created.

## API routes

- \`GET /api/v1/admin/products/{productId}/files\` — list file metadata for an existing product.
- \`POST /api/v1/admin/products/{productId}/files\` — upload one ZIP/PDF file as multipart field \`file\`.
- \`GET /api/v1/customer/orders/{orderId}/downloads\` — return temporary signed links for purchased templates after ownership and payment checks.

The admin routes require the existing catalog read/write permissions. Customer downloads use the existing authenticated customer session.

## Important operational note

The current checkout flow creates orders with \`paymentStatus: not_started\`, and no payment gateway is integrated yet. Consequently, customer downloads remain unavailable until a trusted payment-verification workflow marks an order as paid. Do not mark orders paid based solely on a customer request.
