using System.Globalization;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Webora.Api;

public static class PayTabsIntegration
{
    public static WebApplication MapPayTabsEndpoints(this WebApplication app)
    {
        app.MapPost("/api/v1/payments/checkout-sessions", async (
            JsonElement input,
            ClaimsPrincipal principal,
            UserManager<IdentityUser> users,
            AppDbContext db,
            IConfiguration configuration,
            IHttpClientFactory clients,
            CancellationToken cancellationToken) =>
        {
            var user = await users.GetUserAsync(principal);
            if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
                || CustomerAuthRules.IsReservedAdminEmail(user.Email))
                return Results.Unauthorized();

            if (input.ValueKind != JsonValueKind.Object
                || !input.TryGetProperty("orderId", out var orderIdValue)
                || orderIdValue.ValueKind != JsonValueKind.String
                || !Guid.TryParse(orderIdValue.GetString(), out var orderId))
                return Results.BadRequest(new { code = "INVALID_ORDER", message = "معرّف الطلب غير صالح." });

            var order = await db.Records.FirstOrDefaultAsync(
                x => x.Id == orderId && x.Resource == "orders" && !x.Archived,
                cancellationToken);
            if (order is null || !IsOwnedBy(order.Payload, user.Id))
                return Results.NotFound(new { code = "ORDER_NOT_FOUND", message = "الطلب غير موجود في حسابك." });

            using var orderDocument = JsonDocument.Parse(order.Payload);
            var orderRoot = orderDocument.RootElement;
            var paymentStatus = StringValue(orderRoot, "paymentStatus");
            if (string.Equals(paymentStatus, "paid", StringComparison.OrdinalIgnoreCase))
                return Results.Conflict(new { code = "ORDER_ALREADY_PAID", message = "تم دفع هذا الطلب مسبقاً." });

            var amount = DecimalValue(orderRoot, "total");
            var currency = StringValue(orderRoot, "currency");
            if (amount is null or <= 0 || !string.Equals(currency, "SAR", StringComparison.OrdinalIgnoreCase))
                return Results.BadRequest(new { code = "INVALID_ORDER_TOTAL", message = "إجمالي الطلب أو العملة غير صالحين." });

            var serverKey = configuration["PAYTABS_SERVER_KEY"];
            var profileId = configuration["PAYTABS_PROFILE_ID"];
            var callbackUrl = configuration["PAYTABS_CALLBACK_URL"];
            var returnUrl = configuration["PAYTABS_RETURN_URL"];
            var baseUrl = configuration["PAYTABS_BASE_URL"] ?? "https://secure.paytabs.sa";
            var mode = configuration["PAYTABS_MODE"] ?? "test";

            if (!string.Equals(mode, "test", StringComparison.OrdinalIgnoreCase))
                return Results.Problem("هذا الإصدار مخصص لوضع الاختبار فقط.", statusCode: StatusCodes.Status503ServiceUnavailable);
            if (string.IsNullOrWhiteSpace(serverKey) || string.IsNullOrWhiteSpace(profileId)
                || string.IsNullOrWhiteSpace(callbackUrl) || string.IsNullOrWhiteSpace(returnUrl)
                || !Uri.TryCreate(baseUrl, UriKind.Absolute, out var gatewayUri)
                || gatewayUri.Scheme != Uri.UriSchemeHttps
                || !string.Equals(gatewayUri.Host, "secure.paytabs.sa", StringComparison.OrdinalIgnoreCase)
                || !IsPublicHttps(callbackUrl) || !IsPublicHttps(returnUrl))
                return Results.Problem("إعدادات PayTabs الاختبارية أو عناوين HTTPS غير مكتملة.", statusCode: StatusCodes.Status503ServiceUnavailable);

            var existingAttempt = await db.Records.AsNoTracking()
                .Where(x => x.Resource == "payments" && !x.Archived)
                .OrderByDescending(x => x.CreatedAt)
                .ToListAsync(cancellationToken);
            var reusable = existingAttempt.FirstOrDefault(x =>
                string.Equals(StringValue(Parse(x.Payload), "orderId"), orderId.ToString(), StringComparison.OrdinalIgnoreCase)
                && string.Equals(StringValue(Parse(x.Payload), "status"), "pending", StringComparison.OrdinalIgnoreCase));
            if (reusable is not null)
            {
                var reusablePayload = Parse(reusable.Payload);
                var savedUrl = StringValue(reusablePayload, "checkoutUrl");
                var savedSession = StringValue(reusablePayload, "tranRef");
                if (!string.IsNullOrWhiteSpace(savedUrl) && Uri.TryCreate(savedUrl, UriKind.Absolute, out var savedUri)
                    && savedUri.Scheme == Uri.UriSchemeHttps && !string.IsNullOrWhiteSpace(savedSession))
                    return Results.Ok(new { data = new { sessionId = savedSession, checkoutUrl = savedUrl } });
            }

            var customerName = StringValue(orderRoot, "customerName") ?? user.UserName ?? "WEBORA customer";
            var customerEmail = StringValue(orderRoot, "customerEmail") ?? user.Email ?? "";
            var customerPhone = StringValue(orderRoot, "phone") ?? "";
            var customerCountry = StringValue(orderRoot, "country") ?? "";
            var customerDetails = new Dictionary<string, string>
            {
                ["name"] = customerName,
                ["email"] = customerEmail,
                ["phone"] = customerPhone
            };
            if (customerCountry.Length == 2 && customerCountry.All(char.IsLetter))
                customerDetails["country"] = customerCountry.ToUpperInvariant();
            var cartDescription = "WEBORA order " + (StringValue(orderRoot, "orderNumber") ?? orderId.ToString("N"));

            var payload = new Dictionary<string, object?>
            {
                ["profile_id"] = int.TryParse(profileId, NumberStyles.None, CultureInfo.InvariantCulture, out var parsedProfile) ? parsedProfile : profileId,
                ["tran_type"] = "sale",
                ["tran_class"] = "ecom",
                ["cart_id"] = orderId.ToString(),
                ["cart_currency"] = "SAR",
                ["cart_amount"] = amount.Value,
                ["cart_description"] = cartDescription,
                ["callback"] = callbackUrl,
                ["return"] = returnUrl,
                ["customer_details"] = customerDetails
            };

            using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(gatewayUri, "/payment/request"));
            request.Headers.TryAddWithoutValidation("Authorization", serverKey);
            request.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            using var response = await clients.CreateClient("PayTabs").SendAsync(request, cancellationToken);
            var responseBody = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode)
                return Results.Problem("تعذر إنشاء جلسة الدفع لدى PayTabs. لم يتم تأكيد أي عملية دفع.", statusCode: StatusCodes.Status502BadGateway);

            JsonDocument gatewayDocument;
            try { gatewayDocument = JsonDocument.Parse(responseBody); }
            catch (JsonException) { return Results.Problem("استجابة بوابة الدفع غير صالحة.", statusCode: StatusCodes.Status502BadGateway); }
            using (gatewayDocument)
            {
                var gatewayRoot = gatewayDocument.RootElement;
                var redirectUrl = StringValue(gatewayRoot, "redirect_url");
                var tranRef = StringValue(gatewayRoot, "tran_ref");
                if (string.IsNullOrWhiteSpace(redirectUrl) || !Uri.TryCreate(redirectUrl, UriKind.Absolute, out var redirectUri)
                    || redirectUri.Scheme != Uri.UriSchemeHttps
                    || !(redirectUri.Host.Equals("paytabs.com", StringComparison.OrdinalIgnoreCase)
                         || redirectUri.Host.EndsWith(".paytabs.com", StringComparison.OrdinalIgnoreCase)
                         || redirectUri.Host.Equals("paytabs.sa", StringComparison.OrdinalIgnoreCase)
                         || redirectUri.Host.EndsWith(".paytabs.sa", StringComparison.OrdinalIgnoreCase))
                    || string.IsNullOrWhiteSpace(tranRef))
                    return Results.Problem("لم تُرجع PayTabs رابط دفع صالحاً.", statusCode: StatusCodes.Status502BadGateway);

                var attempt = new ResourceRecord
                {
                    Resource = "payments",
                    Payload = JsonSerializer.Serialize(new
                    {
                        provider = "paytabs",
                        mode = "test",
                        profileId,
                        orderId = orderId.ToString(),
                        tranRef,
                        amount = amount.Value,
                        currency = "SAR",
                        status = "pending",
                        checkoutUrl = redirectUrl,
                        createdAt = DateTimeOffset.UtcNow
                    })
                };
                db.Records.Add(attempt);
                var orderNode = JsonNode.Parse(order.Payload)!.AsObject();
                orderNode["paymentStatus"] = "pending";
                orderNode["paymentProvider"] = "paytabs";
                orderNode["paymentReference"] = tranRef;
                orderNode["updatedAt"] = DateTimeOffset.UtcNow;
                order.Payload = orderNode.ToJsonString();
                order.UpdatedAt = DateTimeOffset.UtcNow;
                await db.SaveChangesAsync(cancellationToken);
                return Results.Ok(new { data = new { sessionId = tranRef, checkoutUrl = redirectUrl } });
            }
        }).RequireAuthorization();

        app.MapPost("/api/v1/payments/paytabs/callback", async (
            HttpRequest request,
            AppDbContext db,
            IConfiguration configuration,
            CancellationToken cancellationToken) =>
        {
            var serverKey = configuration["PAYTABS_SERVER_KEY"];
            if (string.IsNullOrWhiteSpace(serverKey))
                return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);

            using var reader = new StreamReader(request.Body, Encoding.UTF8, leaveOpen: true);
            var rawBody = await reader.ReadToEndAsync(cancellationToken);
            var signature = request.Headers["Signature"].ToString();
            if (!VerifyCallbackSignature(rawBody, signature, serverKey))
                return Results.StatusCode(StatusCodes.Status403Forbidden);

            JsonDocument document;
            try { document = JsonDocument.Parse(rawBody); }
            catch (JsonException) { return Results.BadRequest(); }
            using (document)
            {
                var root = document.RootElement;
                var configuredProfile = configuration["PAYTABS_PROFILE_ID"];
                var callbackProfile = StringValue(root, "profile_id");
                var cartId = StringValue(root, "cart_id");
                var tranRef = StringValue(root, "tran_ref");
                var callbackCurrency = StringValue(root, "cart_currency");
                var callbackAmount = DecimalValue(root, "cart_amount");
                var transactionType = StringValue(root, "tran_type");
                var transactionClass = StringValue(root, "tran_class");
                if (string.IsNullOrWhiteSpace(configuredProfile)
                    || !string.Equals(callbackProfile, configuredProfile, StringComparison.Ordinal)
                    || !Guid.TryParse(cartId, out var orderId)
                    || string.IsNullOrWhiteSpace(tranRef)
                    || !string.Equals(callbackCurrency, "SAR", StringComparison.OrdinalIgnoreCase)
                    || callbackAmount is null
                    || transactionType is not null && !string.Equals(transactionType, "sale", StringComparison.OrdinalIgnoreCase)
                    || transactionClass is not null && !string.Equals(transactionClass, "ecom", StringComparison.OrdinalIgnoreCase))
                    return Results.BadRequest();

                var order = await db.Records.FirstOrDefaultAsync(
                    x => x.Id == orderId && x.Resource == "orders" && !x.Archived,
                    cancellationToken);
                if (order is null) return Results.NotFound();

                using var orderDocument = JsonDocument.Parse(order.Payload);
                var orderRoot = orderDocument.RootElement;
                var expectedAmount = DecimalValue(orderRoot, "total");
                if (expectedAmount is null || expectedAmount.Value != callbackAmount.Value
                    || !string.Equals(StringValue(orderRoot, "currency"), callbackCurrency, StringComparison.OrdinalIgnoreCase))
                    return Results.BadRequest();

                var paymentResult = root.TryGetProperty("payment_result", out var paymentResultValue)
                    ? paymentResultValue : default;
                var responseStatus = paymentResult.ValueKind == JsonValueKind.Object
                    ? StringValue(paymentResult, "response_status") : null;
                var isPaid = string.Equals(responseStatus, "A", StringComparison.OrdinalIgnoreCase);

                var paymentRows = await db.Records
                    .Where(x => x.Resource == "payments" && !x.Archived)
                    .ToListAsync(cancellationToken);
                var attempt = paymentRows.FirstOrDefault(x =>
                    string.Equals(StringValue(Parse(x.Payload), "tranRef"), tranRef, StringComparison.Ordinal));
                if (attempt is null) return Results.NotFound();
                var attemptRoot = Parse(attempt.Payload);
                if (!string.Equals(StringValue(attemptRoot, "orderId"), orderId.ToString(), StringComparison.OrdinalIgnoreCase)
                    || DecimalValue(attemptRoot, "amount") != callbackAmount
                    || !string.Equals(StringValue(attemptRoot, "currency"), "SAR", StringComparison.OrdinalIgnoreCase)
                    || !string.Equals(StringValue(attemptRoot, "profileId"), configuredProfile, StringComparison.Ordinal))
                    return Results.Conflict();

                var attemptNode = JsonNode.Parse(attempt.Payload)!.AsObject();
                attemptNode["status"] = isPaid ? "paid" : "failed";
                attemptNode["callbackReceivedAt"] = DateTimeOffset.UtcNow;
                attempt.Payload = attemptNode.ToJsonString();
                attempt.UpdatedAt = DateTimeOffset.UtcNow;

                if (isPaid && !string.Equals(StringValue(orderRoot, "paymentStatus"), "paid", StringComparison.OrdinalIgnoreCase))
                {
                    var orderNode = JsonNode.Parse(order.Payload)!.AsObject();
                    orderNode["paymentStatus"] = "paid";
                    orderNode["status"] = "confirmed";
                    orderNode["paymentProvider"] = "paytabs";
                    orderNode["paymentReference"] = tranRef;
                    orderNode["paidAt"] = DateTimeOffset.UtcNow;
                    orderNode["updatedAt"] = DateTimeOffset.UtcNow;
                    order.Payload = orderNode.ToJsonString();
                    order.UpdatedAt = DateTimeOffset.UtcNow;
                }
                else if (!isPaid && !string.Equals(StringValue(orderRoot, "paymentStatus"), "paid", StringComparison.OrdinalIgnoreCase))
                {
                    var orderNode = JsonNode.Parse(order.Payload)!.AsObject();
                    orderNode["paymentStatus"] = "failed";
                    orderNode["paymentProvider"] = "paytabs";
                    orderNode["paymentReference"] = tranRef;
                    orderNode["updatedAt"] = DateTimeOffset.UtcNow;
                    order.Payload = orderNode.ToJsonString();
                    order.UpdatedAt = DateTimeOffset.UtcNow;
                }

                await db.SaveChangesAsync(cancellationToken);
                return Results.Ok(new { received = true });
            }
        }).AllowAnonymous();

        // The browser return is informational only. Payment state is changed exclusively by the signed server callback.
        app.MapPost("/api/v1/payments/paytabs/return", (IConfiguration configuration) =>
        {
            var frontend = configuration["PAYTABS_FRONTEND_URL"] ?? "https://webora-storefront.onrender.com";
            if (!Uri.TryCreate(frontend, UriKind.Absolute, out var frontendUri) || frontendUri.Scheme != Uri.UriSchemeHttps)
                return Results.Problem("عنوان واجهة المتجر غير صالح.", statusCode: StatusCodes.Status503ServiceUnavailable);
            return Results.Redirect(new Uri(frontendUri, "/?payment=processing").ToString());
        }).AllowAnonymous();

        app.MapGet("/api/v1/payments/{tranRef}", async (
            string tranRef,
            ClaimsPrincipal principal,
            UserManager<IdentityUser> users,
            AppDbContext db,
            CancellationToken cancellationToken) =>
        {
            var user = await users.GetUserAsync(principal);
            if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole))
                return Results.Unauthorized();

            var rows = await db.Records.AsNoTracking()
                .Where(x => x.Resource == "payments" && !x.Archived)
                .ToListAsync(cancellationToken);
            var payment = rows.FirstOrDefault(x =>
                string.Equals(StringValue(Parse(x.Payload), "tranRef"), tranRef, StringComparison.Ordinal));
            if (payment is null) return Results.NotFound();
            var orderIdText = StringValue(Parse(payment.Payload), "orderId");
            if (!Guid.TryParse(orderIdText, out var orderId)) return Results.NotFound();
            var order = await db.Records.AsNoTracking().FirstOrDefaultAsync(
                x => x.Id == orderId && x.Resource == "orders" && !x.Archived, cancellationToken);
            if (order is null || !IsOwnedBy(order.Payload, user.Id)) return Results.NotFound();
            return Results.Ok(new { data = new { paymentId = tranRef, status = StringValue(Parse(payment.Payload), "status"), orderId } });
        }).RequireAuthorization();

        return app;
    }

    private static bool VerifyCallbackSignature(string rawBody, string suppliedSignature, string serverKey)
    {
        if (string.IsNullOrWhiteSpace(suppliedSignature) || suppliedSignature.Length != 64)
            return false;
        try
        {
            var expected = HMACSHA256.HashData(Encoding.UTF8.GetBytes(serverKey), Encoding.UTF8.GetBytes(rawBody));
            var supplied = Convert.FromHexString(suppliedSignature);
            return supplied.Length == expected.Length && CryptographicOperations.FixedTimeEquals(expected, supplied);
        }
        catch (FormatException) { return false; }
    }

    private static bool IsPublicHttps(string value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps;

    private static bool IsOwnedBy(string payload, string userId)
    {
        var root = Parse(payload);
        return string.Equals(StringValue(root, "customerId"), userId, StringComparison.Ordinal);
    }

    private static JsonElement Parse(string payload)
    {
        using var document = JsonDocument.Parse(payload);
        return document.RootElement.Clone();
    }

    private static string? StringValue(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object && element.TryGetProperty(name, out var value)
            ? value.ValueKind == JsonValueKind.String ? value.GetString()
                : value.ValueKind == JsonValueKind.Number ? value.GetRawText() : null
            : null;

    private static decimal? DecimalValue(JsonElement element, string name)
    {
        if (element.ValueKind != JsonValueKind.Object || !element.TryGetProperty(name, out var value))
            return null;
        if (value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out var number)) return number;
        if (value.ValueKind == JsonValueKind.String
            && decimal.TryParse(value.GetString(), NumberStyles.Number, CultureInfo.InvariantCulture, out number)) return number;
        return null;
    }
}
