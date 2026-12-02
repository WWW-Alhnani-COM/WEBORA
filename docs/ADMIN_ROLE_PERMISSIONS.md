# WEBORA administrator role permissions

The backend enforces authorization on the API. Hiding a menu item in the frontend is not an access-control boundary.

## Roles

| Role | Read access | Write access |
|---|---|---|
| `super_admin` | All resources | All administrative operations |
| `catalog_manager` | Catalog | Catalog resources (products, categories, services, promotions, hosting plans) |
| `sales_manager` | Orders, sales, customers | No write routes are currently granted |
| `support_agent` | Support tickets, customers | Support write permission is defined; ticket mutation routes are not implemented yet |
| `content_editor` | Content | Content resources (pages, articles, banners, navigation) |

## Restricted administrative endpoints

- `GET /api/v1/admin/overview`: `reports.read` (currently super admin only).
- `GET /api/v1/admin/roles`: `roles.manage` (super admin only).
- `GET /api/v1/admin/audit-logs`: `audit.read` (super admin only).
- `GET /api/v1/admin/settings/store`: `settings.read` (super admin only).
- `PUT /api/v1/admin/settings/store`: `settings.write` (super admin only).

Every route remains inside the authenticated `AdminOnly` route group and additionally requires its specific permission policy.

## Important implementation boundary

The current resource API stores JSON payloads in a generic record table. These role policies protect access to the existing administrative endpoints; they do not mean that checkout, payment processing, customer accounts, subscriptions, or digital delivery are implemented.
