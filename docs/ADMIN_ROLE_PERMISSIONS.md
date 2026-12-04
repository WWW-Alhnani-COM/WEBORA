# WEBORA single administrator access model

WEBORA administration is restricted to exactly one configured account:

- Email: `webora@admin.com`
- Identity role: `super_admin`
- The approved email is enforced as a fixed application-level identity: `webora@admin.com`

## Enforcement

- Login rejects every email except the configured administrator email.
- The authenticated admin API group requires both the configured email claim and the `super_admin` role.
- Every administrative permission is granted to this sole account; no specialist or secondary administrator roles are supported.
- The application does not rely on a configurable admin email; the approved address is fixed in the authorization code.
- At startup, legacy specialist roles are removed and their memberships revoked. Any `super_admin` assignment on another account is also revoked. User accounts and customer data are not deleted.
- The bootstrap password is used only to create the configured administrator if that account does not already exist. Existing credentials are not reset or overwritten.

## Operational requirements

1. Keep `BOOTSTRAP_ADMIN_EMAIL` set to `webora@admin.com` in Render.
2. Keep `BOOTSTRAP_ADMIN_PASSWORD` configured only if needed for first-time creation; do not rotate an existing password through this setting.
3. Do not create additional admin users or assign the `super_admin` role to another account.
4. The role-management API is not exposed.

## Scope boundary

This change secures access to the existing admin API. It does not mean all commerce operations, checkout, payment processing, customer accounts, subscriptions, or digital delivery have been implemented.
