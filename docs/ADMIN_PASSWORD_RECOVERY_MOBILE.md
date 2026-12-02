# WEBORA mobile administrator password recovery

The standalone page at:

`https://webora-storefront.onrender.com/admin-recovery/`

lets the existing `super_admin` account submit the one-time recovery request from a phone browser. No terminal or additional app is required.

## Before opening the page

1. In the Render dashboard, confirm the WEBORA API service has the temporary `ADMIN_PASSWORD_RECOVERY_TOKEN` environment variable configured.
2. Use a newly generated private secret of at least 32 characters. Do not send it in chat, screenshots, URLs, or support messages.
3. Wait for the API service to finish restarting.

## Submit the recovery

1. Open `https://webora-storefront.onrender.com/admin-recovery/`.
2. Confirm the email is `webora@admin.com`.
3. Enter the temporary recovery token in the token field.
4. Enter the new password in the password field. It must be at least 12 characters and include uppercase, lowercase, a digit, and a non-alphanumeric character.
5. Tap **تنفيذ استعادة كلمة المرور** and wait for the result.

The page sends the token in the `X-WEBORA-Recovery-Token` HTTPS header and the password in the JSON request body. It does not put either value in the URL or browser storage. Both fields are cleared after each attempt.

## Immediately after success

1. Open the WEBORA API service in Render.
2. Delete `ADMIN_PASSWORD_RECOVERY_TOKEN` from Environment.
3. Save the change and wait for the API service to restart. This disables the recovery endpoint.
4. Open `https://webora-storefront.onrender.com/admin` and sign in with `webora@admin.com` and the new password.
5. Refresh the dashboard, then sign out and verify that the login page returns.

## Troubleshooting

- **401:** The recovery token is incorrect.
- **404:** The recovery endpoint is disabled, or the administrator account was not found.
- **409:** The one-time recovery token has already been consumed.
- **400/422:** The password does not meet the Identity password policy.
- **Network/CORS error:** Check that the storefront URL remains in the API `CORS_ORIGINS` configuration and that both Render services are live.

Never leave the temporary recovery token configured after a successful reset. Never commit the token or a real administrator password to the repository.
