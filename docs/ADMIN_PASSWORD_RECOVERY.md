# WEBORA administrator password recovery

Use this only when the existing `super_admin` password is unavailable. The endpoint does not create or delete users.

## 1. Configure a temporary recovery secret

In the Render Dashboard, open the **WEBORA API** service and add:

- Key: `ADMIN_PASSWORD_RECOVERY_TOKEN`
- Value: a newly generated random secret with at least 32 characters (prefer 48+ random bytes).

Keep this secret private. Save the environment change and wait for the API service to finish restarting.

## 2. Submit the one-time recovery request

From a trusted terminal, enter the temporary token and new password without echoing them:

```bash
read -s -p "Temporary recovery token: " RECOVERY_TOKEN; echo
read -s -p "New administrator password: " NEW_PASSWORD; echo
curl --fail-with-body --silent --show-error \
  -X POST "https://webora-api.onrender.com/api/v1/admin/auth/recover" \
  -H "Content-Type: application/json" \
  -H "X-WEBORA-Recovery-Token: ${RECOVERY_TOKEN}" \
  --data "$(jq -n --arg email "webora@admin.com" --arg newPassword "$NEW_PASSWORD" '{email:$email,newPassword:$newPassword}')"
unset RECOVERY_TOKEN NEW_PASSWORD
```

Use a unique password that meets the Identity policy: at least 12 characters with uppercase, lowercase, a digit, and a non-alphanumeric character. Do not reuse a password from another service.

A successful response is `{"status":"password_reset",...}`. The endpoint only accepts one successful use for the configured recovery secret. Failed password-policy validation does not consume it.

## 3. Remove the temporary secret immediately

After a successful reset, remove `ADMIN_PASSWORD_RECOVERY_TOKEN` from the Render service environment and save the change. This restarts the service and disables the recovery endpoint. Do not leave the recovery secret configured.

## 4. Verify administrator access

Open https://webora-storefront.onrender.com/admin and sign in with `webora@admin.com` and the new password. Confirm the dashboard loads and the session remains active after refreshing the page. Then use the dashboard's sign-out action and confirm the login screen returns.

## Security notes

- The endpoint returns 404 when no valid recovery secret is configured.
- Only an existing account holding the `super_admin` role can be recovered.
- Password policy is enforced by ASP.NET Core Identity.
- Successful recovery invalidates existing Identity security-stamp sessions and records the one-time token as consumed in the Identity token store.
- Never send the recovery token or new password in chat, URLs, query strings, screenshots, or logs.
