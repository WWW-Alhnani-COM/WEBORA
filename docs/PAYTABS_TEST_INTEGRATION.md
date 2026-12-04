# PayTabs test integration

WEBORA uses PayTabs Hosted Payment Page (HPP). Card data is entered on PayTabs-hosted pages; the WEBORA frontend never receives or stores card numbers or CVV.

## Render environment variables

Configure these on the `webora-api` service:

| Variable | Value |
|---|---|
| `PAYTABS_MODE` | `test` |
| `PAYTABS_PROFILE_ID` | `138954` |
| `PAYTABS_SERVER_KEY` | The newly rotated **test Server Key**, entered directly in Render |
| `PAYTABS_BASE_URL` | `https://secure.paytabs.sa` |
| `PAYTABS_CALLBACK_URL` | `https://webora-api.onrender.com/api/v1/payments/paytabs/callback` |
| `PAYTABS_RETURN_URL` | `https://webora-api.onrender.com/api/v1/payments/paytabs/return` |
| `PAYTABS_FRONTEND_URL` | `https://webora-storefront.onrender.com` |

Do not add the Server Key to GitHub, frontend/Vite variables, source files, or chat messages. The mobile SDK key is not used by this web Hosted Payment Page integration.

## Payment lifecycle

1. The authenticated customer submits checkout. WEBORA creates the order and calculates all item prices from its database.
2. The frontend asks the backend to create a PayTabs session using the saved order ID. The backend loads the order again and uses its stored SAR total.
3. The backend calls PayTabs `POST /payment/request` and returns the hosted `redirect_url`.
4. PayTabs sends a server-to-server callback. WEBORA verifies the `Signature` header against the exact raw request body using HMAC-SHA256 and the Server Key.
5. WEBORA checks the profile, order ID, transaction reference, currency, and amount against the stored order and payment attempt. Only an approved response (`payment_result.response_status = A`) changes the order to `paid`.
6. The browser return endpoint is informational only; it cannot mark an order paid. Template downloads continue to require `paymentStatus = paid`.

Payment attempts and order state are stored in the existing PostgreSQL `Records` table; no schema migration is required.

## Test-only safeguards

- The API rejects any mode other than `test`.
- The gateway endpoint is restricted to the Saudi PayTabs host.
- Server credentials remain backend-only.
- Callback signature verification fails closed.
- The customer must own the order associated with the payment attempt.
- Duplicate callbacks do not create a second payment attempt or duplicate a paid state.

## Before testing

1. Confirm the rotated test Server Key is saved in Render as `PAYTABS_SERVER_KEY`.
2. Add the other variables above and redeploy the API.
3. Confirm the API deployment is healthy.
4. Place a low-value test order using PayTabs test-card details from the merchant dashboard/documentation.
5. Confirm the order changes to paid only after the signed callback is received, then verify that the purchased template download becomes available.

Live credentials and live mode are intentionally not supported by this change.
