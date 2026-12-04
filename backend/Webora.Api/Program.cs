using System.Security.Claims;
using Microsoft.AspNetCore.Http.Features;
using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.AspNetCore.DataProtection;
using System.Security.Cryptography.X509Certificates;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Webora.Api;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 55L * 1024 * 1024);
builder.Services.Configure<FormOptions>(options => options.MultipartBodyLengthLimit = 55L * 1024 * 1024);
var connection = builder.Configuration.GetConnectionString("Default") ?? builder.Configuration["DATABASE_URL"];
if (string.IsNullOrWhiteSpace(connection))
    throw new InvalidOperationException("DATABASE_URL or ConnectionStrings__Default must be configured.");
if (connection.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) || connection.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
{
    var uri = new Uri(connection);
    var userInfo = uri.UserInfo.Split(':', 2);
    connection = $"Host={uri.Host};Port={(uri.Port > 0 ? uri.Port : 5432)};Database={uri.AbsolutePath.TrimStart('/')};Username={Uri.UnescapeDataString(userInfo[0])};Password={Uri.UnescapeDataString(userInfo.ElementAtOrDefault(1) ?? "")};SSL Mode=Require;Trust Server Certificate=true";
}

builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(connection));
builder.Services.AddSingleton<IAmazonS3>(_ =>
{
    var endpoint = builder.Configuration["SUPABASE_S3_ENDPOINT"];
    var region = builder.Configuration["SUPABASE_S3_REGION"];
    var accessKey = builder.Configuration["SUPABASE_S3_ACCESS_KEY_ID"];
    var secretKey = builder.Configuration["SUPABASE_S3_SECRET_ACCESS_KEY"];
    if (string.IsNullOrWhiteSpace(endpoint) || string.IsNullOrWhiteSpace(region)
        || string.IsNullOrWhiteSpace(accessKey) || string.IsNullOrWhiteSpace(secretKey))
        throw new InvalidOperationException("Supabase S3 storage configuration is incomplete.");
    return new AmazonS3Client(new BasicAWSCredentials(accessKey, secretKey), new AmazonS3Config
    {
        ServiceURL = endpoint,
        ForcePathStyle = true,
        AuthenticationRegion = region
    });
});
var dataProtectionCertificateBase64 = builder.Configuration["DATA_PROTECTION_CERTIFICATE_BASE64"];
var dataProtectionCertificatePassword = builder.Configuration["DATA_PROTECTION_CERTIFICATE_PASSWORD"];
if (string.IsNullOrWhiteSpace(dataProtectionCertificateBase64) || string.IsNullOrWhiteSpace(dataProtectionCertificatePassword))
    throw new InvalidOperationException("Persistent Data Protection certificate configuration is required.");
var dataProtectionCertificate = X509CertificateLoader.LoadPkcs12(
    Convert.FromBase64String(dataProtectionCertificateBase64),
    dataProtectionCertificatePassword,
    X509KeyStorageFlags.EphemeralKeySet);
builder.Services.AddDataProtection()
    .SetApplicationName("WEBORA")
    .PersistKeysToDbContext<AppDbContext>()
    .ProtectKeysWithCertificate(dataProtectionCertificate);
builder.Services.AddIdentity<IdentityUser, IdentityRole>(o =>
{
    o.Password.RequiredLength = 12;
    o.Password.RequireDigit = true;
    o.Password.RequireUppercase = true;
    o.Password.RequireLowercase = true;
    o.Password.RequireNonAlphanumeric = true;
    o.Lockout.MaxFailedAccessAttempts = 5;
    o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
    o.User.RequireUniqueEmail = true;
}).AddEntityFrameworkStores<AppDbContext>().AddDefaultTokenProviders();

builder.Services.ConfigureApplicationCookie(o =>
{
    o.Cookie.Name = "__Host-WEBORA.Admin";
    o.Cookie.HttpOnly = true;
    o.Cookie.SecurePolicy = CookieSecurePolicy.Always;
    // The storefront and API use separate onrender.com hosts; browsers classify these requests as cross-site.
    // None is required for the credentialed cross-origin fetches; Secure remains mandatory.
    o.Cookie.SameSite = SameSiteMode.None;
    o.Cookie.Path = "/";
    o.SlidingExpiration = true;
    o.ExpireTimeSpan = TimeSpan.FromHours(8);
    o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
    o.Events.OnRedirectToAccessDenied = c => { c.Response.StatusCode = 403; return Task.CompletedTask; };
});

var origins = (builder.Configuration["CORS_ORIGINS"] ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
builder.Services.AddCors(o => o.AddPolicy("storefront", p =>
{
    if (origins.Length > 0) p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials();
}));
var configuredAdminEmail = RolePermissions.SoleAdminEmail;
builder.Services.AddAuthorization(o =>
{
    o.AddPolicy("AdminOnly", p => p.RequireAuthenticatedUser()
        .RequireAssertion(context => RolePermissions.IsSoleAdmin(context.User)));
    foreach (var permission in new[]
    {
        "catalog.read", "catalog.write", "orders.read", "sales.read", "customers.read",
        "support.read", "support.write", "content.read", "content.write", "reports.read",
        "audit.read", "settings.read", "settings.write"
    })
    {
        o.AddPolicy("Permission:" + permission, p => p.RequireAuthenticatedUser()
            .RequireAssertion(context => RolePermissions.HasPermission(context.User, permission)));
    }
});
builder.Services.AddHealthChecks();

var app = builder.Build();

// Serve the storefront from the API origin so browser authentication cookies remain first-party.
app.UseDefaultFiles();
app.UseStaticFiles();
app.Use(async (context, next) =>
{
    var isPayTabsServerCallback =
        HttpMethods.IsPost(context.Request.Method)
        && context.Request.Path.Equals("/api/v1/payments/callback", StringComparison.OrdinalIgnoreCase);
    var isPayTabsBrowserReturn =
        (HttpMethods.IsGet(context.Request.Method) || HttpMethods.IsPost(context.Request.Method))
        && context.Request.Path.Equals("/api/v1/payments/return", StringComparison.OrdinalIgnoreCase);

    // PayTabs callbacks are authenticated by their HMAC signature in the callback handler.
    // The browser return endpoint only redirects and does not mutate payment/order state.
    // Keep origin validation for every other state-changing request.
    if (!isPayTabsServerCallback && !isPayTabsBrowserReturn
        && (HttpMethods.IsPost(context.Request.Method) || HttpMethods.IsPut(context.Request.Method) || HttpMethods.IsPatch(context.Request.Method) || HttpMethods.IsDelete(context.Request.Method)))
    {
        var origin = context.Request.Headers.Origin.ToString();
        if (!string.IsNullOrEmpty(origin) && origins.Length > 0 && !origins.Contains(origin, StringComparer.OrdinalIgnoreCase))
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            await context.Response.WriteAsJsonAsync(new ApiError("ORIGIN_REJECTED", "مصدر الطلب غير مسموح."));
            return;
        }
    }
    await next();
});
if (origins.Length > 0) app.UseCors("storefront");
app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health");

// Readiness includes a live database connectivity check. Keep /health as a lightweight liveness probe.
app.MapGet("/health/ready", async (AppDbContext db, ILogger<Program> logger, CancellationToken cancellationToken) =>
{
    try
    {
        var databaseConnected = await db.Database.CanConnectAsync(cancellationToken);
        return databaseConnected
            ? Results.Ok(new { status = "ready", database = "connected" })
            : Results.Json(new { status = "unhealthy", database = "unavailable" }, statusCode: StatusCodes.Status503ServiceUnavailable);
    }
    catch (Exception exception)
    {
        logger.LogError(exception, "WEBORA readiness check could not connect to PostgreSQL.");
        return Results.Json(new { status = "unhealthy", database = "unavailable" }, statusCode: StatusCodes.Status503ServiceUnavailable);
    }
});

app.MapGet("/api/v1/catalog/categories", async (AppDbContext db) =>
{
    var records = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "categories" && !x.Archived)
        .OrderBy(x => x.CreatedAt).ToListAsync();
    var visible = records.Where(x => IsPublished(x.Payload)).Select(ToRecord).ToArray();
    return Results.Ok(new { data = visible });
});

app.MapGet("/api/v1/catalog/products", async (HttpRequest request, AppDbContext db) =>
{
    var page = Math.Clamp(int.TryParse(request.Query["page"], out var p) ? p : 1, 1, 100000);
    var size = Math.Clamp(int.TryParse(request.Query["pageSize"], out var s) ? s : 24, 1, 100);
    var search = request.Query["search"].ToString().Trim();
    var categoryId = request.Query["categoryId"].ToString();
    var categories = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "categories" && !x.Archived).ToListAsync();
    var publishedCategories = categories.Where(x => IsPublished(x.Payload)).ToList();
    var categoryNames = publishedCategories.ToDictionary(x => x.Id.ToString(), x => ReadString(x.Payload, "name"));
    var categoryEnglishNames = publishedCategories.ToDictionary(x => x.Id.ToString(), x => ReadString(x.Payload, "nameEn"));
    var products = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "products" && !x.Archived)
        .OrderByDescending(x => x.CreatedAt).ToListAsync();
    var visible = products.Where(x => IsPublished(x.Payload)
        && categoryNames.ContainsKey(ReadString(x.Payload, "categoryId") ?? "")
        && (string.IsNullOrWhiteSpace(categoryId) || ReadString(x.Payload, "categoryId") == categoryId)
        && (string.IsNullOrWhiteSpace(search)
            || (ReadString(x.Payload, "name") ?? "").Contains(search, StringComparison.OrdinalIgnoreCase)
            || (ReadString(x.Payload, "description") ?? "").Contains(search, StringComparison.OrdinalIgnoreCase)))
        .ToList();
    var data = visible.Skip((page - 1) * size).Take(size).Select(x =>
    {
        var row = (Dictionary<string, object?>)ToRecord(x);
        var categoryKey = ReadString(x.Payload, "categoryId")!;
        row["categoryName"] = categoryNames[categoryKey];
        row["categoryNameEn"] = categoryEnglishNames[categoryKey];
        return row;
    }).ToArray();
    return Results.Ok(new { data, meta = new { page, pageSize = size, total = visible.Count } });
});

app.MapGet("/api/v1/catalog/products/{slug}", async (string slug, AppDbContext db) =>
{
    var products = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "products" && !x.Archived).ToListAsync();
    var product = products.FirstOrDefault(x =>
        string.Equals(ReadString(x.Payload, "slug"), slug, StringComparison.OrdinalIgnoreCase)
        && IsPublished(x.Payload));
    if (product is null) return Results.NotFound(new ApiError("NOT_FOUND", "المنتج غير موجود أو غير منشور."));
    var categoryId = ReadString(product.Payload, "categoryId");
    var category = Guid.TryParse(categoryId, out var categoryGuid) ? await db.Records.AsNoTracking()
        .FirstOrDefaultAsync(x => x.Resource == "categories" && x.Id == categoryGuid && !x.Archived) : null;
    if (category is null || !IsPublished(category.Payload))
        return Results.NotFound(new ApiError("NOT_FOUND", "المنتج غير متاح حالياً."));
    var row = (Dictionary<string, object?>)ToRecord(product);
    row["categoryName"] = ReadString(category.Payload, "name");
    row["categoryNameEn"] = ReadString(category.Payload, "nameEn");
    return Results.Ok(new { data = row });
});


app.MapGet("/api/v1/content/banners", async (AppDbContext db) =>
{
    var now = DateTimeOffset.UtcNow;
    var records = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "content/banners" && !x.Archived)
        .ToListAsync();
    var visible = records
        .Where(x => IsPublished(x.Payload) && IsWithinPublicationWindow(x.Payload, now))
        .OrderBy(x => ReadInteger(x.Payload, "position") ?? int.MaxValue)
        .ThenBy(x => x.CreatedAt)
        .Select(ToRecord)
        .ToArray();
    return Results.Ok(new { data = visible, meta = new { total = visible.Length, generatedAt = now } });
});


app.MapGet("/api/v1/services", async (AppDbContext db) =>
{
    var records = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "services" && !x.Archived)
        .ToListAsync();
    var visible = records.Where(x => IsPublished(x.Payload))
        .OrderBy(x => ReadInteger(x.Payload, "position") ?? int.MaxValue)
        .ThenBy(x => x.CreatedAt)
        .Select(ToRecord)
        .ToArray();
    return Results.Ok(new { data = visible, meta = new { total = visible.Length } });
});

app.MapGet("/api/v1/hosting/plans", async (AppDbContext db) =>
{
    var records = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "hosting/plans" && !x.Archived)
        .ToListAsync();
    var visible = records.Where(x => IsPublished(x.Payload))
        .OrderBy(x => ReadInteger(x.Payload, "position") ?? int.MaxValue)
        .ThenBy(x => x.CreatedAt)
        .Select(ToRecord)
        .ToArray();
    return Results.Ok(new { data = visible, meta = new { total = visible.Length } });
});

app.MapGet("/api/v1/content/pages/{slug}", async (string slug, AppDbContext db) =>
{
    var records = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "content/pages" && !x.Archived)
        .ToListAsync();
    var page = records.FirstOrDefault(x => IsPublished(x.Payload)
        && string.Equals(ReadString(x.Payload, "slug"), slug, StringComparison.OrdinalIgnoreCase));
    return page is null
        ? Results.NotFound(new ApiError("CONTENT_NOT_FOUND", "الصفحة غير موجودة أو غير منشورة."))
        : Results.Ok(new { data = ToRecord(page) });
});

app.MapGet("/api/v1/content/articles", async (AppDbContext db) =>
{
    var records = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "content/articles" && !x.Archived)
        .ToListAsync();
    var articles = records.Where(x => IsPublished(x.Payload))
        .OrderBy(x => ReadInteger(x.Payload, "position") ?? int.MaxValue)
        .ThenByDescending(x => x.CreatedAt)
        .Select(ToRecord)
        .ToArray();
    return Results.Ok(new { data = articles, meta = new { total = articles.Length } });
});

app.MapGet("/api/v1/content/navigation", async (AppDbContext db) =>
{
    var records = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "content/navigation" && !x.Archived)
        .ToListAsync();
    var links = records.Where(x => IsPublished(x.Payload))
        .OrderBy(x => ReadString(x.Payload, "placement"))
        .ThenBy(x => ReadInteger(x.Payload, "position") ?? int.MaxValue)
        .Select(ToRecord)
        .ToArray();
    return Results.Ok(new { data = links, meta = new { total = links.Length } });
});




app.MapPost("/api/v1/contact-messages", async (JsonElement input, AppDbContext db) =>
{
    if (input.ValueKind != JsonValueKind.Object)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "بيانات الرسالة غير صالحة."));
    var raw = input.GetRawText();
    var name = ReadString(raw, "name");
    var email = ReadString(raw, "email");
    var subject = ReadString(raw, "subject");
    var message = ReadString(raw, "message");
    if (string.IsNullOrWhiteSpace(name) || name.Length is < 2 or > 120
        || string.IsNullOrWhiteSpace(email) || email.Length > 254
        || !System.Net.Mail.MailAddress.TryCreate(email, out _)
        || string.IsNullOrWhiteSpace(subject) || subject.Length is < 2 or > 180
        || string.IsNullOrWhiteSpace(message) || message.Length is < 10 or > 5000)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "تحقق من الاسم والبريد والموضوع والرسالة."));

    var record = new ResourceRecord
    {
        Resource = "contact-messages",
        Payload = JsonSerializer.Serialize(new
        {
            name, email, subject, message,
            status = "new",
            submittedAt = DateTimeOffset.UtcNow
        })
    };
    db.Records.Add(record);
    db.AuditLogs.Add(new AuditLog { ActorId = "public", Action = "create", Resource = "contact-messages", ResourceId = record.Id.ToString() });
    await db.SaveChangesAsync();
    return Results.Created($"/api/v1/contact-messages/{record.Id}", new { data = new { id = record.Id, status = "received" } });
});

app.MapPost("/api/v1/service-requests", async (JsonElement input, AppDbContext db) =>
{
    if (input.ValueKind != JsonValueKind.Object)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "بيانات طلب عرض السعر غير صالحة."));
    var raw = input.GetRawText();
    var name = ReadString(raw, "name");
    var email = ReadString(raw, "email");
    var serviceId = ReadString(raw, "serviceId");
    var budget = ReadString(raw, "budget");
    var details = ReadString(raw, "details");
    if (string.IsNullOrWhiteSpace(name) || name.Length is < 2 or > 120
        || string.IsNullOrWhiteSpace(email) || email.Length > 254
        || !System.Net.Mail.MailAddress.TryCreate(email, out _)
        || string.IsNullOrWhiteSpace(serviceId) || serviceId.Length > 100
        || string.IsNullOrWhiteSpace(details) || details.Length is < 15 or > 5000
        || budget is { Length: > 80 })
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "تحقق من الاسم والبريد والخدمة وتفاصيل المشروع."));

    var serviceRecords = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "services" && !x.Archived)
        .ToListAsync();
    var service = serviceRecords.FirstOrDefault(x => IsPublished(x.Payload)
        && string.Equals(ReadString(x.Payload, "slug"), serviceId, StringComparison.OrdinalIgnoreCase));
    if (service is null)
        return Results.BadRequest(new ApiError("INVALID_SERVICE", "الخدمة المحددة غير متاحة حالياً."));

    var record = new ResourceRecord
    {
        Resource = "service-requests",
        Payload = JsonSerializer.Serialize(new
        {
            name, email, serviceId,
            serviceName = ReadString(service.Payload, "name"),
            budget, details,
            status = "new",
            submittedAt = DateTimeOffset.UtcNow
        })
    };
    db.Records.Add(record);
    db.AuditLogs.Add(new AuditLog { ActorId = "public", Action = "create", Resource = "service-requests", ResourceId = record.Id.ToString() });
    await db.SaveChangesAsync();
    return Results.Created($"/api/v1/service-requests/{record.Id}", new { data = new { id = record.Id, status = "received" } });
});

// Product images are stored in PostgreSQL's existing Records JSONB table.
// Each upload gets an immutable URL, so replacing an image never breaks old references.
app.MapPost("/api/v1/admin/product-images", async (HttpRequest request, ClaimsPrincipal actor, AppDbContext db) =>
{
    if (!request.HasFormContentType)
        return Results.BadRequest(new ApiError("INVALID_UPLOAD", "يجب إرسال الصورة بصيغة multipart/form-data."));

    var form = await request.ReadFormAsync();
    var file = form.Files.GetFile("file");
    if (file is null || file.Length == 0)
        return Results.BadRequest(new ApiError("FILE_REQUIRED", "اختر ملف صورة أولاً."));
    const long maxImageBytes = 4 * 1024 * 1024;
    if (file.Length > maxImageBytes)
        return Results.BadRequest(new ApiError("FILE_TOO_LARGE", "الحد الأقصى لحجم الصورة 4 ميجابايت."));

    var allowedTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg", "image/png", "image/webp"
    };
    if (!allowedTypes.Contains(file.ContentType))
        return Results.BadRequest(new ApiError("INVALID_IMAGE_TYPE", "الصيغ المدعومة هي JPG وPNG وWebP فقط."));

    await using var input = file.OpenReadStream();
    using var memory = new MemoryStream();
    await input.CopyToAsync(memory);
    var bytes = memory.ToArray();
    var validSignature = file.ContentType.ToLowerInvariant() switch
    {
        "image/jpeg" => bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF,
        "image/png" => bytes.Length >= 8 && bytes.Take(8).SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }),
        "image/webp" => bytes.Length >= 12 && Encoding.ASCII.GetString(bytes, 0, 4) == "RIFF" && Encoding.ASCII.GetString(bytes, 8, 4) == "WEBP",
        _ => false
    };
    if (!validSignature)
        return Results.BadRequest(new ApiError("INVALID_IMAGE_CONTENT", "محتوى الملف لا يطابق صيغة الصورة المحددة."));

    var image = new ResourceRecord
    {
        Resource = "product-images",
        Payload = JsonSerializer.Serialize(new
        {
            contentType = file.ContentType.ToLowerInvariant(),
            data = Convert.ToBase64String(bytes),
            fileName = Path.GetFileName(file.FileName)
        })
    };
    db.Records.Add(image);
    db.AuditLogs.Add(Audit(actor, "upload", "product-images", image.Id.ToString()));
    await db.SaveChangesAsync();
    return Results.Created($"/api/v1/catalog/images/{image.Id}", new
    {
        data = new { id = image.Id, url = $"/api/v1/catalog/images/{image.Id}" }
    });
}).RequireAuthorization("AdminOnly");

app.MapGet("/api/v1/catalog/images/{id:guid}", async (Guid id, AppDbContext db) =>
{
    var image = await db.Records.AsNoTracking().FirstOrDefaultAsync(x =>
        x.Id == id && x.Resource == "product-images" && !x.Archived);
    if (image is null) return Results.NotFound();
    try
    {
        using var payload = JsonDocument.Parse(image.Payload);
        var root = payload.RootElement;
        var contentType = root.GetProperty("contentType").GetString();
        var encoded = root.GetProperty("data").GetString();
        if (string.IsNullOrWhiteSpace(contentType) || string.IsNullOrWhiteSpace(encoded)) return Results.NotFound();
        var bytes = Convert.FromBase64String(encoded);
        return Results.File(bytes, contentType, enableRangeProcessing: false);
    }
    catch (Exception exception) when (exception is JsonException or FormatException or KeyNotFoundException)
    {
        return Results.NotFound();
    }
});


// Banner images use the same PostgreSQL-backed storage pattern as product images.
app.MapPost("/api/v1/admin/content/banner-images", async (HttpRequest request, ClaimsPrincipal actor, AppDbContext db) =>
{
    if (!request.HasFormContentType)
        return Results.BadRequest(new ApiError("INVALID_UPLOAD", "يجب إرسال الصورة بصيغة multipart/form-data."));

    var form = await request.ReadFormAsync();
    var file = form.Files.GetFile("file");
    if (file is null || file.Length == 0)
        return Results.BadRequest(new ApiError("FILE_REQUIRED", "اختر ملف صورة أولاً."));
    const long maxImageBytes = 4 * 1024 * 1024;
    if (file.Length > maxImageBytes)
        return Results.BadRequest(new ApiError("FILE_TOO_LARGE", "الحد الأقصى لحجم الصورة 4 ميجابايت."));

    var allowedTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "image/jpeg", "image/png", "image/webp" };
    if (!allowedTypes.Contains(file.ContentType))
        return Results.BadRequest(new ApiError("INVALID_IMAGE_TYPE", "الصيغ المدعومة هي JPG وPNG وWebP فقط."));

    await using var input = file.OpenReadStream();
    using var memory = new MemoryStream();
    await input.CopyToAsync(memory);
    var bytes = memory.ToArray();
    var validSignature = file.ContentType.ToLowerInvariant() switch
    {
        "image/jpeg" => bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF,
        "image/png" => bytes.Length >= 8 && bytes.Take(8).SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }),
        "image/webp" => bytes.Length >= 12 && Encoding.ASCII.GetString(bytes, 0, 4) == "RIFF" && Encoding.ASCII.GetString(bytes, 8, 4) == "WEBP",
        _ => false
    };
    if (!validSignature)
        return Results.BadRequest(new ApiError("INVALID_IMAGE_CONTENT", "محتوى الملف لا يطابق صيغة الصورة المحددة."));

    var image = new ResourceRecord
    {
        Resource = "banner-images",
        Payload = JsonSerializer.Serialize(new
        {
            contentType = file.ContentType.ToLowerInvariant(),
            data = Convert.ToBase64String(bytes),
            fileName = Path.GetFileName(file.FileName)
        })
    };
    db.Records.Add(image);
    db.AuditLogs.Add(Audit(actor, "upload", "banner-images", image.Id.ToString()));
    await db.SaveChangesAsync();
    return Results.Created($"/api/v1/content/banner-images/{image.Id}", new
    {
        data = new { id = image.Id, url = $"/api/v1/content/banner-images/{image.Id}" }
    });
}).RequireAuthorization("AdminOnly").RequireAuthorization("Permission:content.write");

app.MapGet("/api/v1/content/banner-images/{id:guid}", async (Guid id, AppDbContext db) =>
{
    var image = await db.Records.AsNoTracking().FirstOrDefaultAsync(x =>
        x.Id == id && x.Resource == "banner-images" && !x.Archived);
    if (image is null) return Results.NotFound();
    try
    {
        using var payload = JsonDocument.Parse(image.Payload);
        var root = payload.RootElement;
        var contentType = root.GetProperty("contentType").GetString();
        var encoded = root.GetProperty("data").GetString();
        if (string.IsNullOrWhiteSpace(contentType) || string.IsNullOrWhiteSpace(encoded)) return Results.NotFound();
        return Results.File(Convert.FromBase64String(encoded), contentType, enableRangeProcessing: false);
    }
    catch (Exception exception) when (exception is JsonException or FormatException or KeyNotFoundException)
    {
        return Results.NotFound();
    }
});


using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    // Preserve the existing EnsureCreated-based production schema, then let EF track
    // the baseline and apply incremental migrations. EnsureCreated is a no-op when
    // the current database already contains tables.
    await db.Database.EnsureCreatedAsync();
    await db.Database.MigrateAsync();
    var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
    if (!await roles.RoleExistsAsync(RolePermissions.SoleAdminRole))
        await roles.CreateAsync(new IdentityRole(RolePermissions.SoleAdminRole));
    if (!await roles.RoleExistsAsync(CustomerAuthRules.CustomerRole))
        await roles.CreateAsync(new IdentityRole(CustomerAuthRules.CustomerRole));

    var users = scope.ServiceProvider.GetRequiredService<UserManager<IdentityUser>>();
    var bootstrapPassword = builder.Configuration["BOOTSTRAP_ADMIN_PASSWORD"];
    if (!string.IsNullOrWhiteSpace(configuredAdminEmail))
    {
        var adminUser = await users.FindByEmailAsync(configuredAdminEmail);
        if (adminUser is null && !string.IsNullOrWhiteSpace(bootstrapPassword))
        {
            adminUser = new IdentityUser { UserName = configuredAdminEmail, Email = configuredAdminEmail, EmailConfirmed = true };
            var created = await users.CreateAsync(adminUser, bootstrapPassword);
            if (!created.Succeeded)
            {
                app.Logger.LogError("Bootstrap administrator creation failed: {Errors}", string.Join("; ", created.Errors.Select(e => e.Code)));
                adminUser = null;
            }
        }

        if (adminUser is not null && !await users.IsInRoleAsync(adminUser, RolePermissions.SoleAdminRole))
        {
            var assigned = await users.AddToRoleAsync(adminUser, RolePermissions.SoleAdminRole);
            if (!assigned.Succeeded)
                app.Logger.LogError("Could not assign the sole administrator role: {Errors}", string.Join("; ", assigned.Errors.Select(e => e.Code)));
        }

        // Remove all legacy specialist roles and revoke super-admin access from every other account.
        foreach (var legacyRole in await roles.Roles.Where(r => r.Name != RolePermissions.SoleAdminRole && r.Name != CustomerAuthRules.CustomerRole).ToListAsync())
        {
            foreach (var member in await users.GetUsersInRoleAsync(legacyRole.Name!))
                await users.RemoveFromRoleAsync(member, legacyRole.Name!);
            await roles.DeleteAsync(legacyRole);
        }

        foreach (var otherAdmin in await users.GetUsersInRoleAsync(RolePermissions.SoleAdminRole))
        {
            if (!string.Equals(otherAdmin.Email, configuredAdminEmail, StringComparison.OrdinalIgnoreCase))
                await users.RemoveFromRoleAsync(otherAdmin, RolePermissions.SoleAdminRole);
        }
    }
    else
    {
        app.Logger.LogCritical("BOOTSTRAP_ADMIN_EMAIL is missing. All admin API access is denied until it is configured.");
    }
}

// Convert the three existing homepage slides into editable database-backed banner records once.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var marker = await db.Records.AsNoTracking()
        .FirstOrDefaultAsync(x => x.Resource == "content/banner-settings" && !x.Archived);
    if (marker is null)
    {
        var existingBanners = await db.Records.AsNoTracking()
            .CountAsync(x => x.Resource == "content/banners" && !x.Archived);
        if (existingBanners == 0)
        {
            var defaults = new[]
            {
                new
                {
                    eyebrow = "مساحتك الرقمية تبدأ من هنا",
                    eyebrowEn = "Your digital space starts here",
                    title = "كل ما يحتاجه مشروعك،",
                    titleEn = "Everything your business needs,",
                    accent = "في عالم رقمي واحد.",
                    accentEn = "in one digital world.",
                    description = "قوالب مواقع احترافية، تطوير مخصص، واستضافة موثوقة. أدوات رقمية تساعد أفكارك على النمو بثقة.",
                    descriptionEn = "Professional website templates, custom development, and dependable hosting for your growing business.",
                    primaryLabel = "استكشف القوالب",
                    primaryLabelEn = "Explore templates",
                    primaryTarget = "templates",
                    secondaryLabel = "اطلب خدمة مخصصة",
                    secondaryLabelEn = "Request a service",
                    secondaryTarget = "services",
                    note = "تصميم متقن. تجربة أبسط. نتائج أوضح.",
                    noteEn = "Thoughtful design. Simpler experiences. Clearer results.",
                    position = 1,
                    status = "active"
                },
                new
                {
                    eyebrow = "حلول رقمية تنمو معك",
                    eyebrowEn = "Digital solutions that grow with you",
                    title = "حوّل فكرتك إلى",
                    titleEn = "Turn your idea into",
                    accent = "تجربة رقمية متكاملة.",
                    accentEn = "a complete digital experience.",
                    description = "من تصميم المواقع إلى تطوير المنصات والحلول المخصصة، نبني تجربة تناسب أهداف أعمالك.",
                    descriptionEn = "From websites to platforms and tailored solutions, we build digital experiences around your business goals.",
                    primaryLabel = "اكتشف خدماتنا",
                    primaryLabelEn = "Explore services",
                    primaryTarget = "services",
                    secondaryLabel = "تحدث مع فريقنا",
                    secondaryLabelEn = "Talk to our team",
                    secondaryTarget = "contact",
                    note = "تصميم متقن. تجربة أبسط. نتائج أوضح.",
                    noteEn = "Thoughtful design. Simpler experiences. Clearer results.",
                    position = 2,
                    status = "active"
                },
                new
                {
                    eyebrow = "استضافة تدعم طموحك",
                    eyebrowEn = "Hosting for your ambitions",
                    title = "أطلق حضورك",
                    titleEn = "Launch your online",
                    accent = "الرقمي بثقة.",
                    accentEn = "presence with confidence.",
                    description = "خطط استضافة واضحة وخيارات مرنة تساعد موقعك على الانطلاق والاستمرار.",
                    descriptionEn = "Flexible hosting plans designed to help your website launch and scale.",
                    primaryLabel = "استكشف الاستضافة",
                    primaryLabelEn = "Explore hosting",
                    primaryTarget = "hosting",
                    secondaryLabel = "تواصل معنا",
                    secondaryLabelEn = "Contact us",
                    secondaryTarget = "contact",
                    note = "تصميم متقن. تجربة أبسط. نتائج أوضح.",
                    noteEn = "Thoughtful design. Simpler experiences. Clearer results.",
                    position = 3,
                    status = "active"
                }
            };
            foreach (var banner in defaults)
            {
                db.Records.Add(new ResourceRecord
                {
                    Resource = "content/banners",
                    Payload = JsonSerializer.Serialize(banner)
                });
            }
        }

        db.Records.Add(new ResourceRecord
        {
            Resource = "content/banner-settings",
            Payload = JsonSerializer.Serialize(new { initialized = true, initializedAt = DateTimeOffset.UtcNow })
        });
        await db.SaveChangesAsync();
    }
}


// Customer identity endpoints. Customer accounts are always assigned the customer role;
// the reserved administrator identity can never be registered or used through these routes.
app.MapPost("/api/v1/auth/register", async (CustomerRegisterRequest input, UserManager<IdentityUser> users, SignInManager<IdentityUser> signIn, AppDbContext db) =>
{
    var name = input.Name?.Trim();
    var email = input.Email?.Trim();
    if (string.IsNullOrWhiteSpace(name) || name.Length < 2 || name.Length > 120)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "الاسم الكامل مطلوب ويجب أن يتراوح بين حرفين و120 حرفاً."));
    if (string.IsNullOrWhiteSpace(email) || !new System.ComponentModel.DataAnnotations.EmailAddressAttribute().IsValid(email))
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "أدخل بريداً إلكترونياً صالحاً."));
    if (string.IsNullOrWhiteSpace(input.Password))
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "كلمة المرور مطلوبة."));
    if (CustomerAuthRules.IsReservedAdminEmail(email))
        return Results.Conflict(new ApiError("EMAIL_UNAVAILABLE", "لا يمكن إنشاء حساب عميل بهذا البريد الإلكتروني."));
    if (await users.FindByEmailAsync(email) is not null)
        return Results.Conflict(new ApiError("EMAIL_ALREADY_REGISTERED", "هذا البريد الإلكتروني مسجل بالفعل. سجّل الدخول بدلاً من إنشاء حساب جديد."));

    var user = new IdentityUser
    {
        UserName = email,
        Email = email,
        EmailConfirmed = false,
        LockoutEnabled = true
    };
    var created = await users.CreateAsync(user, input.Password);
    if (!created.Succeeded)
        return Results.BadRequest(new ApiError("REGISTRATION_INVALID", string.Join(" ", created.Errors.Select(error => error.Description))));

    var assigned = await users.AddToRoleAsync(user, CustomerAuthRules.CustomerRole);
    if (!assigned.Succeeded)
    {
        await users.DeleteAsync(user);
        return Results.Problem("تعذر إعداد صلاحيات حساب العميل. حاول مرة أخرى لاحقاً.");
    }

    var claim = await users.AddClaimAsync(user, new Claim(CustomerAuthRules.DisplayNameClaim, name));
    if (!claim.Succeeded)
    {
        await users.DeleteAsync(user);
        return Results.Problem("تعذر حفظ بيانات حساب العميل. حاول مرة أخرى لاحقاً.");
    }

    // Persist an administrator notification for each newly registered customer.
    // Notifications use the existing PostgreSQL Records JSONB store.
    db.Records.Add(new ResourceRecord
    {
        Resource = "notifications",
        Payload = JsonSerializer.Serialize(new
        {
            title = "عميل جديد",
            message = $"تم إنشاء حساب عميل جديد: {email}",
            type = "customer_registered",
            relatedResource = "customers",
            relatedId = user.Id,
            isRead = false,
            createdAt = DateTimeOffset.UtcNow
        })
    });
    await db.SaveChangesAsync();
    await signIn.SignInAsync(user, isPersistent: false);
    return Results.Created("/api/v1/auth/me", new
    {
        data = new { id = user.Id, email = user.Email, name }
    });
}).AllowAnonymous();

app.MapPost("/api/v1/auth/login", async (LoginRequest input, UserManager<IdentityUser> users, SignInManager<IdentityUser> signIn) =>
{
    var email = input.Email?.Trim();
    if (string.IsNullOrWhiteSpace(email) || CustomerAuthRules.IsReservedAdminEmail(email))
        return Results.Json(new ApiError("INVALID_CREDENTIALS", "البريد الإلكتروني أو كلمة المرور غير صحيحة."), statusCode: StatusCodes.Status401Unauthorized);

    var user = await users.FindByEmailAsync(email);
    if (user is null || !CustomerAuthRules.CanAuthenticateAsCustomer(user.Email, await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)))
        return Results.Json(new ApiError("INVALID_CREDENTIALS", "البريد الإلكتروني أو كلمة المرور غير صحيحة."), statusCode: StatusCodes.Status401Unauthorized);

    var result = await signIn.PasswordSignInAsync(user, input.Password, isPersistent: false, lockoutOnFailure: true);
    if (!result.Succeeded)
        return Results.Json(new ApiError("INVALID_CREDENTIALS", "البريد الإلكتروني أو كلمة المرور غير صحيحة أو الحساب مقفل مؤقتاً."), statusCode: StatusCodes.Status401Unauthorized);

    var claims = await users.GetClaimsAsync(user);
    var displayName = claims.FirstOrDefault(claim => claim.Type == CustomerAuthRules.DisplayNameClaim)?.Value ?? user.UserName;
    return Results.Ok(new { data = new { id = user.Id, email = user.Email, name = displayName } });
}).AllowAnonymous();

app.MapGet("/api/v1/auth/me", async (ClaimsPrincipal principal, UserManager<IdentityUser> users) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();

    var claims = await users.GetClaimsAsync(user);
    var displayName = claims.FirstOrDefault(claim => claim.Type == CustomerAuthRules.DisplayNameClaim)?.Value ?? user.UserName;
    return Results.Ok(new { data = new { id = user.Id, email = user.Email, name = displayName } });
}).RequireAuthorization();

app.MapPost("/api/v1/auth/logout", async (SignInManager<IdentityUser> signIn) =>
{
    await signIn.SignOutAsync();
    return Results.NoContent();
}).AllowAnonymous();

app.MapPost("/api/v1/checkout", async (JsonElement input, ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();
    if (input.ValueKind != JsonValueKind.Object
        || !input.TryGetProperty("customer", out var customer) || customer.ValueKind != JsonValueKind.Object
        || !input.TryGetProperty("items", out var requestedItems) || requestedItems.ValueKind != JsonValueKind.Array
        || requestedItems.GetArrayLength() is < 1 or > 30)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "بيانات الطلب أو عناصر السلة غير صالحة."));

    string? CustomerText(string key) => customer.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString()?.Trim() : null;
    var customerName = CustomerText("fullName");
    var customerEmail = CustomerText("email");
    var phone = CustomerText("phone");
    var country = CustomerText("country");
    var notes = CustomerText("notes");
    if (string.IsNullOrWhiteSpace(customerName) || customerName.Length is < 2 or > 120
        || string.IsNullOrWhiteSpace(customerEmail) || customerEmail.Length > 254
        || !System.Net.Mail.MailAddress.TryCreate(customerEmail, out _)
        || string.IsNullOrWhiteSpace(phone) || phone.Length is < 6 or > 40
        || string.IsNullOrWhiteSpace(country) || country.Length > 5
        || notes is { Length: > 2000 })
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "تحقق من بيانات العميل ورقم الجوال والدولة."));

    var products = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "products" && !x.Archived)
        .ToListAsync();
    var plans = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "hosting/plans" && !x.Archived)
        .ToListAsync();
    var orderItems = new List<object>();
    decimal subtotal = 0;

    foreach (var requested in requestedItems.EnumerateArray())
    {
        if (requested.ValueKind != JsonValueKind.Object
            || !requested.TryGetProperty("id", out var idValue) || idValue.ValueKind != JsonValueKind.String
            || !requested.TryGetProperty("kind", out var kindValue) || kindValue.ValueKind != JsonValueKind.String
            || !requested.TryGetProperty("qty", out var quantityValue) || !quantityValue.TryGetInt32(out var quantity)
            || quantity is < 1 or > 20)
            return Results.BadRequest(new ApiError("INVALID_CART_ITEM", "أحد عناصر السلة غير صالح."));

        var itemId = idValue.GetString() ?? "";
        var kind = kindValue.GetString() ?? "";
        string? itemName = null;
        decimal unitPrice = 0;
        string itemSlug;

        if (kind == "template")
        {
            itemSlug = itemId;
            var product = products.FirstOrDefault(x => IsPublished(x.Payload)
                && string.Equals(ReadString(x.Payload, "slug"), itemSlug, StringComparison.OrdinalIgnoreCase));
            if (product is null)
                return Results.BadRequest(new ApiError("PRODUCT_UNAVAILABLE", "أحد المنتجات لم يعد متاحاً."));
            itemName = ReadString(product.Payload, "name");
            unitPrice = ReadDecimal(product.Payload, "price") ?? 0;
            if (unitPrice <= 0)
                return Results.BadRequest(new ApiError("INVALID_PRODUCT_PRICE", "تعذر التحقق من سعر أحد المنتجات."));
        }
        else if (kind == "hosting")
        {
            if (!itemId.StartsWith("hosting-", StringComparison.OrdinalIgnoreCase))
                return Results.BadRequest(new ApiError("INVALID_HOSTING_PLAN", "معرّف باقة الاستضافة غير صالح."));
            itemSlug = itemId["hosting-".Length..];
            var plan = plans.FirstOrDefault(x => IsPublished(x.Payload)
                && string.Equals(ReadString(x.Payload, "slug"), itemSlug, StringComparison.OrdinalIgnoreCase));
            if (plan is null)
                return Results.BadRequest(new ApiError("HOSTING_PLAN_UNAVAILABLE", "باقة الاستضافة لم تعد متاحة."));
            if (!requested.TryGetProperty("price", out var requestedPrice) || !requestedPrice.TryGetDecimal(out var selectedPrice))
                return Results.BadRequest(new ApiError("INVALID_HOSTING_PRICE", "تعذر التحقق من سعر باقة الاستضافة."));
            var monthly = ReadDecimal(plan.Payload, "monthlyPrice");
            var annual = ReadDecimal(plan.Payload, "annualPrice");
            if (selectedPrice <= 0 || (selectedPrice != monthly && selectedPrice != annual))
                return Results.BadRequest(new ApiError("HOSTING_PRICE_CHANGED", "تغير سعر الباقة. حدّث السلة قبل إكمال الطلب."));
            unitPrice = selectedPrice;
            itemName = ReadString(plan.Payload, "name");
        }
        else
        {
            return Results.BadRequest(new ApiError("INVALID_ITEM_KIND", "نوع أحد عناصر السلة غير مدعوم."));
        }

        var lineTotal = unitPrice * quantity;
        subtotal += lineTotal;
        orderItems.Add(new
        {
            id = itemId,
            slug = itemSlug,
            kind,
            name = itemName ?? "منتج",
            quantity,
            unitPrice,
            total = lineTotal
        });
    }

    var orderId = Guid.NewGuid();
    var orderNumber = $"WB-{DateTimeOffset.UtcNow:yyyyMMdd}-{orderId.ToString("N")[..6].ToUpperInvariant()}";
    var record = new ResourceRecord
    {
        Id = orderId,
        Resource = "orders",
        Payload = JsonSerializer.Serialize(new
        {
            orderNumber,
            customerId = user.Id,
            customerName,
            customerEmail,
            phone,
            country,
            notes,
            items = orderItems,
            currency = "SAR",
            subtotal,
            discount = 0m,
            total = subtotal,
            status = "pending_payment",
            paymentStatus = "not_started",
            fulfillmentStatus = "unfulfilled",
            createdAt = DateTimeOffset.UtcNow
        })
    };
    db.Records.Add(record);
    db.AuditLogs.Add(Audit(principal, "create", "orders", orderId.ToString()));
    await db.SaveChangesAsync();
    return Results.Created($"/api/v1/customer/orders/{orderId}", new
    {
        data = new { id = orderId, orderNumber, total = subtotal, currency = "SAR", status = "pending_payment", paymentStatus = "not_started" }
    });
}).RequireAuthorization();

// Customer order portal. Every query is scoped to the authenticated customer identity.
var customerApi = app.MapGroup("/api/v1/customer").RequireAuthorization();

customerApi.MapGet("/profile", async (ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();
    var claims = await users.GetClaimsAsync(user);
    var displayName = claims.FirstOrDefault(x => x.Type == CustomerAuthRules.DisplayNameClaim)?.Value ?? user.UserName ?? "";
    var records = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "customer-profiles" && !x.Archived)
        .ToListAsync();
    var profile = records.FirstOrDefault(x => string.Equals(ReadString(x.Payload, "customerId"), user.Id, StringComparison.Ordinal));
    return Results.Ok(new
    {
        data = new
        {
            name = profile is null ? displayName : ReadString(profile.Payload, "name") ?? displayName,
            email = user.Email,
            phone = profile is null ? "" : ReadString(profile.Payload, "phone") ?? "",
            country = profile is null ? "SA" : ReadString(profile.Payload, "country") ?? "SA"
        }
    });
});

customerApi.MapPut("/profile", async (JsonElement input, ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();
    if (input.ValueKind != JsonValueKind.Object)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "بيانات الملف الشخصي غير صالحة."));
    var raw = input.GetRawText();
    var name = ReadString(raw, "name");
    var phone = ReadString(raw, "phone");
    var country = ReadString(raw, "country");
    if (string.IsNullOrWhiteSpace(name) || name.Length is < 2 or > 120
        || string.IsNullOrWhiteSpace(phone) || phone.Length is < 6 or > 40
        || string.IsNullOrWhiteSpace(country) || country.Length > 5)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "الاسم ورقم الجوال والدولة مطلوبة ويجب التحقق من صحتها."));

    var records = await db.Records
        .Where(x => x.Resource == "customer-profiles" && !x.Archived)
        .ToListAsync();
    var profile = records.FirstOrDefault(x => string.Equals(ReadString(x.Payload, "customerId"), user.Id, StringComparison.Ordinal));
    if (profile is null)
    {
        profile = new ResourceRecord { Resource = "customer-profiles" };
        db.Records.Add(profile);
    }
    profile.Payload = JsonSerializer.Serialize(new { customerId = user.Id, name, email = user.Email, phone, country });
    profile.UpdatedAt = DateTimeOffset.UtcNow;

    var claims = await users.GetClaimsAsync(user);
    var displayNameClaim = claims.FirstOrDefault(x => x.Type == CustomerAuthRules.DisplayNameClaim);
    var claimResult = displayNameClaim is null
        ? await users.AddClaimAsync(user, new System.Security.Claims.Claim(CustomerAuthRules.DisplayNameClaim, name))
        : await users.ReplaceClaimAsync(user, displayNameClaim, new System.Security.Claims.Claim(CustomerAuthRules.DisplayNameClaim, name));
    if (!claimResult.Succeeded)
        return Results.BadRequest(new ApiError("PROFILE_UPDATE_FAILED", "تعذر تحديث اسم الحساب."));
    db.AuditLogs.Add(Audit(principal, "update", "customer-profiles", profile.Id.ToString()));
    await db.SaveChangesAsync();
    return Results.Ok(new { data = new { name, email = user.Email, phone, country } });
});

customerApi.MapGet("/support-tickets", async (ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();
    var records = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "support-tickets" && !x.Archived)
        .OrderByDescending(x => x.CreatedAt)
        .ToListAsync();
    var owned = records.Where(x => string.Equals(ReadString(x.Payload, "customerId"), user.Id, StringComparison.Ordinal))
        .Select(ToRecord).ToArray();
    return Results.Ok(new { data = owned, meta = new { total = owned.Length } });
});

customerApi.MapPost("/support-tickets", async (JsonElement input, ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();
    if (input.ValueKind != JsonValueKind.Object)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "بيانات التذكرة غير صالحة."));
    var raw = input.GetRawText();
    var subject = ReadString(raw, "subject");
    var message = ReadString(raw, "message");
    var category = ReadString(raw, "category") ?? "general";
    var claims = await users.GetClaimsAsync(user);
    var customerName = claims.FirstOrDefault(x => x.Type == CustomerAuthRules.DisplayNameClaim)?.Value ?? user.UserName;
    if (string.IsNullOrWhiteSpace(subject) || subject.Length is < 4 or > 160
        || string.IsNullOrWhiteSpace(message) || message.Length is < 10 or > 4000
        || category.Length > 60)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "عنوان التذكرة والرسالة مطلوبان ويجب التحقق من طولهما."));
    var now = DateTimeOffset.UtcNow;
    var ticket = new ResourceRecord
    {
        Resource = "support-tickets",
        Payload = JsonSerializer.Serialize(new
        {
            customerId = user.Id,
            customerName,
            customerEmail = user.Email,
            subject,
            category,
            priority = "normal",
            status = "open",
            messages = new[] { new { sender = "customer", message, createdAt = now } },
            createdAt = now
        })
    };
    db.Records.Add(ticket);
    db.AuditLogs.Add(Audit(principal, "create", "support-tickets", ticket.Id.ToString()));
    await db.SaveChangesAsync();
    return Results.Created($"/api/v1/customer/support-tickets/{ticket.Id}", new { data = new { id = ticket.Id, status = "open" } });
});

customerApi.MapGet("/support-tickets/{id:guid}", async (Guid id, ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();
    var ticket = await db.Records.AsNoTracking()
        .FirstOrDefaultAsync(x => x.Id == id && x.Resource == "support-tickets" && !x.Archived);
    if (ticket is null || !string.Equals(ReadString(ticket.Payload, "customerId"), user.Id, StringComparison.Ordinal))
        return Results.NotFound(new ApiError("TICKET_NOT_FOUND", "تذكرة الدعم غير موجودة."));
    return Results.Ok(new { data = ToRecord(ticket) });
});

customerApi.MapPost("/support-tickets/{id:guid}/messages", async (Guid id, JsonElement input, ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();
    var message = input.ValueKind == JsonValueKind.Object ? ReadString(input.GetRawText(), "message") : null;
    if (string.IsNullOrWhiteSpace(message) || message.Length is < 2 or > 4000)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "نص الرسالة مطلوب بحد أقصى 4000 حرف."));
    var ticket = await db.Records.FirstOrDefaultAsync(x => x.Id == id && x.Resource == "support-tickets" && !x.Archived);
    if (ticket is null || !string.Equals(ReadString(ticket.Payload, "customerId"), user.Id, StringComparison.Ordinal))
        return Results.NotFound(new ApiError("TICKET_NOT_FOUND", "تذكرة الدعم غير موجودة."));
    var status = ReadString(ticket.Payload, "status");
    if (status is "closed" or "resolved")
        return Results.BadRequest(new ApiError("TICKET_CLOSED", "هذه التذكرة مغلقة. افتح تذكرة جديدة لمتابعة الموضوع."));
    var payload = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(ticket.Payload) ?? new();
    var messages = new List<object>();
    if (payload.TryGetValue("messages", out var existingMessages) && existingMessages.ValueKind == JsonValueKind.Array)
        messages.AddRange(existingMessages.EnumerateArray().Select(item => (object)item.Clone()));
    messages.Add(new { sender = "customer", message, createdAt = DateTimeOffset.UtcNow });
    payload["messages"] = JsonSerializer.SerializeToElement(messages);
    payload["status"] = JsonSerializer.SerializeToElement("open");
    ticket.Payload = JsonSerializer.Serialize(payload);
    ticket.UpdatedAt = DateTimeOffset.UtcNow;
    db.AuditLogs.Add(Audit(principal, "reply", "support-tickets", id.ToString()));
    await db.SaveChangesAsync();
    return Results.Ok(new { data = ToRecord(ticket) });
});

customerApi.MapGet("/notifications", async (HttpRequest request, ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole) || CustomerAuthRules.IsReservedAdminEmail(user.Email)) return (IResult)Results.Unauthorized();
    var page = Math.Clamp(int.TryParse(request.Query["page"], out var p) ? p : 1, 1, 100000);
    var size = Math.Clamp(int.TryParse(request.Query["pageSize"], out var s) ? s : 10, 1, 50);
    var all = await db.Records.AsNoTracking().Where(x => x.Resource == "customer-notifications" && !x.Archived).OrderByDescending(x => x.CreatedAt).ToListAsync();
    var owned = all.Where(x => string.Equals(ReadString(x.Payload, "customerId"), user.Id, StringComparison.Ordinal)).ToList();
    var unread = owned.Count(x => !PayloadBoolean(x.Payload, "isRead"));
    return Results.Ok(new { data = owned.Skip((page - 1) * size).Take(size).Select(ToRecord).ToArray(), meta = new { page, pageSize = size, total = owned.Count, unread } });
});
customerApi.MapPost("/notifications/{id:guid}/read", async (Guid id, ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole) || CustomerAuthRules.IsReservedAdminEmail(user.Email)) return (IResult)Results.Unauthorized();
    var notification = await db.Records.FirstOrDefaultAsync(x => x.Id == id && x.Resource == "customer-notifications" && !x.Archived);
    if (notification is null || !string.Equals(ReadString(notification.Payload, "customerId"), user.Id, StringComparison.Ordinal)) return (IResult)Results.NotFound(new ApiError("NOT_FOUND", "الإشعار غير موجود."));
    try { var payload = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(notification.Payload) ?? new(); payload["isRead"] = JsonSerializer.SerializeToElement(true); notification.Payload = JsonSerializer.Serialize(payload); notification.UpdatedAt = DateTimeOffset.UtcNow; await db.SaveChangesAsync(); return (IResult)Results.Ok(new { data = ToRecord(notification) }); }
    catch (JsonException) { return (IResult)Results.BadRequest(new ApiError("INVALID_NOTIFICATION", "تعذر قراءة بيانات الإشعار.")); }
});

customerApi.MapGet("/subscriptions", async (ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();
    var records = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "subscriptions" && !x.Archived)
        .OrderByDescending(x => x.CreatedAt)
        .ToListAsync();
    var owned = records.Where(x => string.Equals(ReadString(x.Payload, "customerId"), user.Id, StringComparison.Ordinal))
        .Select(ToRecord).ToArray();
    return Results.Ok(new { data = owned, meta = new { total = owned.Length } });
});

customerApi.MapGet("/invoices", async (ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();
    var records = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "invoices" && !x.Archived)
        .OrderByDescending(x => x.CreatedAt)
        .ToListAsync();
    var owned = records.Where(x => string.Equals(ReadString(x.Payload, "customerId"), user.Id, StringComparison.Ordinal))
        .Select(ToRecord).ToArray();
    return Results.Ok(new { data = owned, meta = new { total = owned.Length } });
});

customerApi.MapGet("/orders", async (ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();

    var records = await db.Records.AsNoTracking()
        .Where(x => x.Resource == "orders" && !x.Archived)
        .OrderByDescending(x => x.CreatedAt).ToListAsync();
    var owned = records.Where(x => IsOwnedByCustomer(x.Payload, user.Id, user.Email))
        .Select(x => ToCustomerOrder(x)).ToArray();
    return Results.Ok(new { data = owned, meta = new { total = owned.Length } });
});
customerApi.MapGet("/orders/{id:guid}/downloads", async (Guid id, ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db, IAmazonS3 s3) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();
    var order = await db.Records.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id && x.Resource == "orders" && !x.Archived);
    if (order is null || !IsOwnedByCustomer(order.Payload, user.Id, user.Email))
        return Results.NotFound(new ApiError("ORDER_NOT_FOUND", "الطلب غير موجود في حسابك."));
    if (!string.Equals(ReadString(order.Payload, "paymentStatus"), "paid", StringComparison.OrdinalIgnoreCase))
        return Results.Json(new ApiError("PAYMENT_REQUIRED", "تتوفر التنزيلات بعد تأكيد دفع الطلب."), statusCode: StatusCodes.Status403Forbidden);
    var purchasedSlugs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    using (var json = JsonDocument.Parse(order.Payload))
    {
        if (json.RootElement.TryGetProperty("items", out var items) && items.ValueKind == JsonValueKind.Array)
            foreach (var item in items.EnumerateArray())
                if (item.ValueKind == JsonValueKind.Object && item.TryGetProperty("kind", out var kind) && kind.GetString() == "template"
                    && item.TryGetProperty("slug", out var slug) && slug.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(slug.GetString()))
                    purchasedSlugs.Add(slug.GetString()!);
    }
    if (purchasedSlugs.Count == 0) return Results.Ok(new { data = Array.Empty<object>() });
    var records = await db.Records.AsNoTracking().Where(x => x.Resource == "template-files" && !x.Archived).ToListAsync();
    var expiresAt = DateTimeOffset.UtcNow.AddMinutes(10);
    var data = records.Where(x => purchasedSlugs.Contains(ReadString(x.Payload, "slug") ?? "")).Select(x =>
    {
        var request = new GetPreSignedUrlRequest { BucketName = "webora-private-assets", Key = ReadString(x.Payload, "objectPath")!, Expires = expiresAt.UtcDateTime, Verb = HttpVerb.GET };
        request.ResponseHeaderOverrides.ContentDisposition = $"attachment; filename*=UTF-8''{Uri.EscapeDataString(ReadString(x.Payload, "filename") ?? "download")}";
        return new { id = x.Id, filename = ReadString(x.Payload, "filename"), size = ReadInteger(x.Payload, "size"), url = s3.GetPreSignedURL(request), expiresAt };
    }).ToArray();
    return Results.Ok(new { data });
});

customerApi.MapGet("/orders/{id:guid}", async (Guid id, ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();

    var record = await db.Records.AsNoTracking()
        .FirstOrDefaultAsync(x => x.Id == id && x.Resource == "orders" && !x.Archived);
    if (record is null || !IsOwnedByCustomer(record.Payload, user.Id, user.Email))
        return Results.NotFound(new ApiError("ORDER_NOT_FOUND", "الطلب غير موجود في حسابك."));
    return Results.Ok(new { data = ToCustomerOrder(record, includeDetails: true) });
});

// PayTabs Hosted Payment Page: credentials stay on the server; order totals are read from PostgreSQL.
app.MapPost("/api/v1/payments/checkout-sessions", async (JsonElement input, ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db, IConfiguration configuration, ILogger<Program> logger, CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();
    if (!input.TryGetProperty("orderId", out var orderIdValue) || orderIdValue.ValueKind != JsonValueKind.String
        || !Guid.TryParse(orderIdValue.GetString(), out var orderId))
        return Results.BadRequest(new ApiError("INVALID_ORDER", "معرّف الطلب غير صالح."));

    var order = await db.Records.FirstOrDefaultAsync(x => x.Id == orderId && x.Resource == "orders" && !x.Archived, cancellationToken);
    if (order is null || !IsOwnedByCustomer(order.Payload, user.Id, user.Email))
        return Results.NotFound(new ApiError("ORDER_NOT_FOUND", "الطلب غير موجود في حسابك."));
    if (string.Equals(ReadString(order.Payload, "paymentStatus"), "paid", StringComparison.OrdinalIgnoreCase))
        return Results.Conflict(new ApiError("ORDER_ALREADY_PAID", "تم دفع هذا الطلب مسبقاً."));
    var amount = ReadDecimal(order.Payload, "total") ?? 0m;
    if (amount <= 0 || !string.Equals(ReadString(order.Payload, "currency"), "SAR", StringComparison.OrdinalIgnoreCase))
        return Results.BadRequest(new ApiError("INVALID_ORDER_AMOUNT", "قيمة الطلب أو العملة غير صالحة للدفع."));

    var serverKey = configuration["PAYTABS_SERVER_KEY"];
    var profileId = configuration["PAYTABS_PROFILE_ID"];
    if (string.IsNullOrWhiteSpace(serverKey) || string.IsNullOrWhiteSpace(profileId)
        || !int.TryParse(profileId, out var parsedProfileId))
        return Results.Problem("إعدادات بوابة الدفع غير مكتملة على الخادم.", statusCode: StatusCodes.Status503ServiceUnavailable);

    var existingAttempts = await db.Records.Where(x => x.Resource == "payments" && !x.Archived).ToListAsync(cancellationToken);
    var existingAttempt = existingAttempts.FirstOrDefault(x =>
        string.Equals(ReadString(x.Payload, "orderId"), orderId.ToString(), StringComparison.OrdinalIgnoreCase)
        && string.Equals(ReadString(x.Payload, "status"), "pending", StringComparison.OrdinalIgnoreCase)
        && DateTimeOffset.TryParse(ReadString(x.Payload, "expiresAt"), out var expiry) && expiry > DateTimeOffset.UtcNow
        && !string.IsNullOrWhiteSpace(ReadString(x.Payload, "checkoutUrl")));
    if (existingAttempt is not null)
        return Results.Ok(new { data = new { sessionId = ReadString(existingAttempt.Payload, "tranRef"), checkoutUrl = ReadString(existingAttempt.Payload, "checkoutUrl"), expiresAt = ReadString(existingAttempt.Payload, "expiresAt") } });

    var apiBase = configuration["PAYTABS_BASE_URL"] ?? "https://secure.paytabs.sa";
    var publicApiBase = (configuration["PAYTABS_PUBLIC_BASE_URL"] ?? "https://webora-api.onrender.com").TrimEnd('/');
    var orderNumber = ReadString(order.Payload, "orderNumber") ?? orderId.ToString();
    var payload = new
    {
        profile_id = parsedProfileId,
        tran_type = "sale",
        tran_class = "ecom",
        cart_id = orderId.ToString(),
        cart_currency = "SAR",
        cart_amount = amount,
        cart_description = "WEBORA order " + orderNumber,
        callback = publicApiBase + "/api/v1/payments/callback",
        @return = publicApiBase + "/api/v1/payments/return?orderId=" + Uri.EscapeDataString(orderId.ToString()),
        customer_details = new
        {
            name = ReadString(order.Payload, "customerName") ?? user.UserName ?? "WEBORA customer",
            email = ReadString(order.Payload, "customerEmail") ?? user.Email,
            phone = ReadString(order.Payload, "phone") ?? "",
            country = (ReadString(order.Payload, "country") ?? "SA").Length == 2 ? ReadString(order.Payload, "country") : "SA"
        }
    };

    using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
    http.DefaultRequestHeaders.TryAddWithoutValidation("authorization", serverKey);
    HttpResponseMessage response;
    try
    {
        response = await http.PostAsJsonAsync(apiBase.TrimEnd('/') + "/payment/request", payload, cancellationToken);
    }
    catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException)
    {
        logger.LogError(exception, "PayTabs session creation request failed for WEBORA order {OrderId}.", orderId);
        return Results.Problem("تعذر الاتصال ببوابة الدفع حالياً. لم يتم تأكيد الدفع.", statusCode: StatusCodes.Status502BadGateway);
    }
    using (response)
    {
        var responseBody = await response.Content.ReadAsStringAsync(cancellationToken);
        string? providerCode = null;
        string? providerMessage = null;
        try
        {
            using var diagnostic = JsonDocument.Parse(responseBody);
            foreach (var key in new[] { "error_code", "code", "response_code" })
                if (TryProperty(diagnostic.RootElement, key, out var value) && value.ValueKind == JsonValueKind.String)
                { providerCode = value.GetString(); if (!string.IsNullOrWhiteSpace(providerCode)) break; }
            foreach (var key in new[] { "error_message", "message", "description" })
                if (TryProperty(diagnostic.RootElement, key, out var value) && value.ValueKind == JsonValueKind.String)
                { providerMessage = value.GetString(); if (!string.IsNullOrWhiteSpace(providerMessage)) break; }
        }
        catch (JsonException) { /* Do not log the provider's raw response body. */ }
        if (!response.IsSuccessStatusCode)
        {
            logger.LogWarning("PayTabs rejected checkout for WEBORA order {OrderId}. HTTP {Status}; provider code {ProviderCode}; message {ProviderMessage}.",
                orderId, (int)response.StatusCode, providerCode, providerMessage is { Length: > 400 } ? providerMessage[..400] : providerMessage);
            return Results.Problem("رفضت بوابة الدفع إنشاء جلسة الدفع. راجع تفاصيل الخطأ في سجلات الخادم.", statusCode: StatusCodes.Status502BadGateway);
        }
        JsonDocument providerResponse;
        try { providerResponse = JsonDocument.Parse(responseBody); }
        catch (JsonException)
        {
            logger.LogWarning("PayTabs returned a non-JSON checkout response for WEBORA order {OrderId}.", orderId);
            return Results.Problem("أعادت بوابة الدفع استجابة غير مفهومة.", statusCode: StatusCodes.Status502BadGateway);
        }
        using (providerResponse)
        {
            var root = providerResponse.RootElement;
            var redirectUrl = TryProperty(root, "redirect_url", out var redirectValue) && redirectValue.ValueKind == JsonValueKind.String ? redirectValue.GetString() : null;
            var tranRef = TryProperty(root, "tran_ref", out var tranValue) && tranValue.ValueKind == JsonValueKind.String ? tranValue.GetString() : null;
            if (!Uri.TryCreate(redirectUrl, UriKind.Absolute, out var checkoutUri)
                || checkoutUri.Scheme != Uri.UriSchemeHttps || string.IsNullOrWhiteSpace(tranRef))
            {
                var code = TryProperty(root, "error_code", out var errorCode) ? errorCode.ToString()
                    : TryProperty(root, "code", out var responseCode) ? responseCode.ToString() : null;
                var message = TryProperty(root, "error_message", out var errorMessage) ? errorMessage.ToString()
                    : TryProperty(root, "message", out var responseMessage) ? responseMessage.ToString() : null;
                logger.LogWarning("PayTabs did not create a checkout URL for WEBORA order {OrderId}. Provider code {ProviderCode}; message {ProviderMessage}.",
                    orderId, code, message is { Length: > 400 } ? message[..400] : message);
                return Results.Problem("لم تُرجع بوابة الدفع رابط دفع صالحاً. راجع تفاصيل الخطأ في سجلات الخادم.", statusCode: StatusCodes.Status502BadGateway);
            }

            var expiresAt = DateTimeOffset.UtcNow.AddMinutes(30);
            var attempt = new ResourceRecord
            {
                Resource = "payments",
                Payload = JsonSerializer.Serialize(new
                {
                    orderId = orderId.ToString(),
                    customerId = user.Id,
                    provider = "paytabs",
                    profileId = profileId,
                    tranRef,
                    checkoutUrl = checkoutUri.ToString(),
                    amount,
                    currency = "SAR",
                    status = "pending",
                    mode = configuration["PAYTABS_MODE"] ?? "test",
                    createdAt = DateTimeOffset.UtcNow,
                    expiresAt
                })
            };
            db.Records.Add(attempt);
            var orderJson = JsonNode.Parse(order.Payload)!.AsObject();
            orderJson["paymentStatus"] = "pending";
            orderJson["paymentProvider"] = "paytabs";
            orderJson["paymentReference"] = tranRef;
            order.Payload = orderJson.ToJsonString();
            order.UpdatedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
            return Results.Ok(new { data = new { sessionId = tranRef, checkoutUrl = checkoutUri.ToString(), expiresAt } });
        }
    }
}).RequireAuthorization();

app.MapPost("/api/v1/payments/callback", async (HttpRequest request, AppDbContext db, IConfiguration configuration, ILogger<Program> logger, CancellationToken cancellationToken) =>
{
    var serverKey = configuration["PAYTABS_SERVER_KEY"];
    if (string.IsNullOrWhiteSpace(serverKey))
        return (IResult)Results.StatusCode(StatusCodes.Status503ServiceUnavailable);

    using var reader = new StreamReader(request.Body, Encoding.UTF8);
    var rawBody = await reader.ReadToEndAsync(cancellationToken);
    var signature = request.Headers["Signature"].FirstOrDefault();
    if (string.IsNullOrWhiteSpace(signature) || string.IsNullOrWhiteSpace(rawBody))
        return Results.Unauthorized();
    var expected = Convert.ToHexStringLower(HMACSHA256.HashData(Encoding.UTF8.GetBytes(serverKey), Encoding.UTF8.GetBytes(rawBody)));
    var supplied = signature.Trim().ToLowerInvariant();
    var expectedBytes = Encoding.ASCII.GetBytes(expected);
    var suppliedBytes = Encoding.ASCII.GetBytes(supplied);
    if (expectedBytes.Length != suppliedBytes.Length || !CryptographicOperations.FixedTimeEquals(expectedBytes, suppliedBytes))
        return Results.Unauthorized();

    JsonDocument callback;
    try { callback = JsonDocument.Parse(rawBody); }
    catch (JsonException) { return Results.BadRequest(new ApiError("INVALID_CALLBACK", "بيانات إشعار الدفع غير صالحة.")); }
    using (callback)
    {
        var root = callback.RootElement;
        string? Field(string key) => TryProperty(root, key, out var value) ? value.ToString() : null;
        var cartId = Field("cart_id");
        var tranRef = Field("tran_ref");
        var callbackProfile = Field("profile_id");
        var currency = Field("cart_currency");
        var responseStatus = TryProperty(root, "payment_result", out var paymentResult)
            && TryProperty(paymentResult, "response_status", out var responseValue) ? responseValue.ToString() : null;
        var amountText = Field("cart_amount");
        if (!Guid.TryParse(cartId, out var orderId) || string.IsNullOrWhiteSpace(tranRef)
            || callbackProfile != configuration["PAYTABS_PROFILE_ID"]
            || !string.Equals(currency, "SAR", StringComparison.OrdinalIgnoreCase)
            || !decimal.TryParse(amountText, System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var callbackAmount))
            return Results.BadRequest(new ApiError("CALLBACK_MISMATCH", "تعذر مطابقة إشعار الدفع مع الطلب."));

        var attempts = await db.Records.Where(x => x.Resource == "payments" && !x.Archived).ToListAsync(cancellationToken);
        var attempt = attempts.FirstOrDefault(x =>
            string.Equals(ReadString(x.Payload, "orderId"), orderId.ToString(), StringComparison.OrdinalIgnoreCase)
            && string.Equals(ReadString(x.Payload, "tranRef"), tranRef, StringComparison.Ordinal));
        var order = await db.Records.FirstOrDefaultAsync(x => x.Id == orderId && x.Resource == "orders" && !x.Archived, cancellationToken);
        if (attempt is null || order is null || (ReadDecimal(attempt.Payload, "amount") ?? -1m) != callbackAmount
            || (ReadDecimal(order.Payload, "total") ?? -1m) != callbackAmount)
        {
            logger.LogWarning("PayTabs callback did not match a WEBORA payment attempt for order {OrderId}.", orderId);
            return Results.BadRequest(new ApiError("CALLBACK_MISMATCH", "بيانات إشعار الدفع لا تطابق محاولة الدفع المسجلة."));
        }
        var attemptStatus = ReadString(attempt.Payload, "status");
        if (string.Equals(attemptStatus, "paid", StringComparison.OrdinalIgnoreCase)
            || string.Equals(attemptStatus, "failed", StringComparison.OrdinalIgnoreCase)
            || string.Equals(ReadString(order.Payload, "paymentStatus"), "paid", StringComparison.OrdinalIgnoreCase))
            return Results.Ok(new { received = true, alreadyProcessed = true });

        var paid = string.Equals(responseStatus, "A", StringComparison.OrdinalIgnoreCase);
        if (!paid)
        {
            var responseCode = TryProperty(paymentResult, "response_code", out var callbackCode) ? callbackCode.ToString() : null;
            var responseMessage = TryProperty(paymentResult, "response_message", out var callbackMessage) ? callbackMessage.ToString() : null;
            logger.LogWarning("PayTabs payment was not approved for WEBORA order {OrderId}. Response status {ResponseStatus}; code {ResponseCode}; message {ResponseMessage}.",
                orderId, responseStatus, responseCode, responseMessage is { Length: > 400 } ? responseMessage[..400] : responseMessage);
        }
        var attemptJson = JsonNode.Parse(attempt.Payload)!.AsObject();
        attemptJson["status"] = paid ? "paid" : "failed";
        attemptJson["responseStatus"] = responseStatus;
        attemptJson["callbackReceivedAt"] = DateTimeOffset.UtcNow;
        attempt.Payload = attemptJson.ToJsonString();
        attempt.UpdatedAt = DateTimeOffset.UtcNow;

        var orderJson = JsonNode.Parse(order.Payload)!.AsObject();
        orderJson["paymentStatus"] = paid ? "paid" : "failed";
        if (paid) orderJson["status"] = "confirmed";
        if (paid) orderJson["paymentConfirmedAt"] = DateTimeOffset.UtcNow.ToString("O");
        else orderJson.Remove("paymentConfirmedAt");
        order.Payload = orderJson.ToJsonString();
        order.UpdatedAt = DateTimeOffset.UtcNow;
        db.AuditLogs.Add(new AuditLog { ActorId = "paytabs", Action = paid ? "payment_confirmed" : "payment_failed", Resource = "orders", ResourceId = orderId.ToString() });
        await db.SaveChangesAsync(cancellationToken);
        return Results.Ok(new { received = true, paid });
    }
}).AllowAnonymous();

app.MapPost("/api/v1/payments/return", async (HttpRequest request, IConfiguration configuration) =>
{
    var orderId = request.Query["orderId"].ToString();
    var storefront = (configuration["STOREFRONT_URL"] ?? "https://webora-storefront.onrender.com").TrimEnd('/');
    return Results.Redirect(storefront + "/checkout?payment=processing&orderId=" + Uri.EscapeDataString(orderId));
}).AllowAnonymous();
app.MapGet("/api/v1/payments/return", (HttpRequest request, IConfiguration configuration) =>
{
    var orderId = request.Query["orderId"].ToString();
    var storefront = (configuration["STOREFRONT_URL"] ?? "https://webora-storefront.onrender.com").TrimEnd('/');
    return Results.Redirect(storefront + "/checkout?payment=processing&orderId=" + Uri.EscapeDataString(orderId));
}).AllowAnonymous();

app.MapGet("/api/v1/payments/orders/{orderId:guid}", async (Guid orderId, ClaimsPrincipal principal, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null || !await users.IsInRoleAsync(user, CustomerAuthRules.CustomerRole)
        || CustomerAuthRules.IsReservedAdminEmail(user.Email))
        return (IResult)Results.Unauthorized();
    var order = await db.Records.AsNoTracking().FirstOrDefaultAsync(x => x.Id == orderId && x.Resource == "orders" && !x.Archived);
    if (order is null || !IsOwnedByCustomer(order.Payload, user.Id, user.Email))
        return Results.NotFound(new ApiError("ORDER_NOT_FOUND", "الطلب غير موجود في حسابك."));
    return Results.Ok(new { data = new { orderId, status = ReadString(order.Payload, "status"), paymentStatus = ReadString(order.Payload, "paymentStatus"), total = ReadDecimal(order.Payload, "total"), currency = ReadString(order.Payload, "currency") } });
}).RequireAuthorization();

app.MapPost("/api/v1/admin/auth/login", async (LoginRequest input, SignInManager<IdentityUser> signIn, UserManager<IdentityUser> users) =>
{
    if (!string.Equals(input.Email?.Trim(), RolePermissions.SoleAdminEmail, StringComparison.OrdinalIgnoreCase))
        return (IResult)Results.Json(new ApiError("INVALID_CREDENTIALS", "بيانات الدخول غير صحيحة."), statusCode: 401);

    var user = await users.FindByEmailAsync(configuredAdminEmail);
    if (user is null || !await users.IsInRoleAsync(user, RolePermissions.SoleAdminRole))
        return Results.Json(new ApiError("INVALID_CREDENTIALS", "بيانات الدخول غير صحيحة."), statusCode: 401);
    var result = await signIn.PasswordSignInAsync(user, input.Password, isPersistent: false, lockoutOnFailure: true);
    if (!result.Succeeded) return Results.Json(new ApiError("INVALID_CREDENTIALS", "بيانات الدخول غير صحيحة أو الحساب مقفل مؤقتاً."), statusCode: 401);
    return Results.Ok(new { data = await AdminDto.Create(user, users) });
}).AllowAnonymous();

app.MapGet("/api/v1/settings/store", async (AppDbContext db) =>
{
    var item = await db.Records.AsNoTracking()
        .FirstOrDefaultAsync(x => x.Resource == "settings/store" && !x.Archived);
    return Results.Ok(new { data = item is null ? (object)new { storeName = "WEBORA", whatsapp = "966503104101", currency = "SAR", locale = "ar" } : JsonSerializer.Deserialize<JsonElement>(item.Payload) });
});

var admin = app.MapGroup("/api/v1/admin").RequireAuthorization("AdminOnly");
admin.MapGet("/auth/me", async (ClaimsPrincipal principal, UserManager<IdentityUser> users) =>
{
    var user = await users.GetUserAsync(principal);
    return user is null ? (IResult)Results.Unauthorized() : Results.Ok(new { data = await AdminDto.Create(user, users) });
});
admin.MapPost("/auth/logout", async (SignInManager<IdentityUser> signIn) =>
{
    await signIn.SignOutAsync();
    return Results.NoContent();
});

admin.MapGet("/products/{productId:guid}/files", async (Guid productId, AppDbContext db) =>
{
    var product = await db.Records.AsNoTracking().FirstOrDefaultAsync(x => x.Id == productId && x.Resource == "products" && !x.Archived);
    if (product is null) return Results.NotFound(new ApiError("PRODUCT_NOT_FOUND", "القالب غير موجود."));
    var records = await db.Records.AsNoTracking().Where(x => x.Resource == "template-files" && !x.Archived).ToListAsync();
    var data = records.Where(x => string.Equals(ReadString(x.Payload, "productId"), productId.ToString(), StringComparison.OrdinalIgnoreCase)).OrderByDescending(x => x.CreatedAt).Select(x => new { id = x.Id, filename = ReadString(x.Payload, "filename"), size = ReadInteger(x.Payload, "size"), uploadedAt = ReadString(x.Payload, "uploadedAt") }).ToArray();
    return Results.Ok(new { data });
}).RequireAuthorization("Permission:catalog.read");

admin.MapPost("/products/{productId:guid}/files", async (Guid productId, HttpRequest request, ClaimsPrincipal actor, AppDbContext db, IAmazonS3 s3, ILogger<Program> logger) =>
{
    if (!request.HasFormContentType) return Results.BadRequest(new ApiError("INVALID_UPLOAD", "يجب إرسال الملف بصيغة multipart/form-data."));
    var form = await request.ReadFormAsync();
    var file = form.Files.GetFile("file");
    if (file is null || file.Length == 0) return Results.BadRequest(new ApiError("FILE_REQUIRED", "اختر ملف ZIP أو PDF أولاً."));
    const long maxBytes = 50L * 1024 * 1024;
    if (file.Length > maxBytes) return Results.BadRequest(new ApiError("FILE_TOO_LARGE", "الحد الأقصى لحجم الملف 50 ميجابايت."));
    var product = await db.Records.FirstOrDefaultAsync(x => x.Id == productId && x.Resource == "products" && !x.Archived);
    if (product is null) return Results.NotFound(new ApiError("PRODUCT_NOT_FOUND", "القالب غير موجود."));
    var slug = ReadString(product.Payload, "slug");
    if (string.IsNullOrWhiteSpace(slug)) return Results.BadRequest(new ApiError("INVALID_PRODUCT", "يجب حفظ رابط القالب المختصر قبل رفع ملفاته."));
    await using var source = file.OpenReadStream();
    using var memory = new MemoryStream();
    await source.CopyToAsync(memory, request.HttpContext.RequestAborted);
    var bytes = memory.ToArray();
    var isPdf = bytes.Length >= 5 && Encoding.ASCII.GetString(bytes, 0, 5) == "%PDF-";
    var isZip = bytes.Length >= 4 && bytes[0] == 0x50 && bytes[1] == 0x4B && ((bytes[2] == 0x03 && bytes[3] == 0x04) || (bytes[2] == 0x05 && bytes[3] == 0x06) || (bytes[2] == 0x07 && bytes[3] == 0x08));
    if (!isPdf && !isZip) return Results.BadRequest(new ApiError("INVALID_FILE_CONTENT", "محتوى الملف لا يطابق ملف PDF أو ZIP صالحاً."));
    var extension = isPdf ? ".pdf" : ".zip";
    var contentType = isPdf ? "application/pdf" : "application/zip";
    var stem = Path.GetFileNameWithoutExtension(Path.GetFileName(file.FileName ?? ""));
    var safeStem = new string((stem ?? "download").Where(ch => char.IsLetterOrDigit(ch) || ch == '-' || ch == '_' || ch == '.').Take(80).ToArray()).Trim('.');
    if (string.IsNullOrWhiteSpace(safeStem)) safeStem = "download";
    var filename = safeStem + extension;
    var objectPath = $"templates/{productId:D}/{Guid.NewGuid():N}/{filename}";
    const string bucket = "webora-private-assets";
    try
    {
        await using var uploadStream = new MemoryStream(bytes, writable: false);
        await s3.PutObjectAsync(new PutObjectRequest { BucketName = bucket, Key = objectPath, InputStream = uploadStream, ContentType = contentType }, request.HttpContext.RequestAborted);
        var metadata = new ResourceRecord { Resource = "template-files", Payload = JsonSerializer.Serialize(new { productId = productId.ToString(), slug, productName = ReadString(product.Payload, "name"), objectPath, filename, contentType, size = bytes.LongLength, sha256 = Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant(), uploadedAt = DateTimeOffset.UtcNow }) };
        db.Records.Add(metadata);
        db.AuditLogs.Add(Audit(actor, "upload", "template-files", metadata.Id.ToString()));
        await db.SaveChangesAsync(request.HttpContext.RequestAborted);
        return Results.Created($"/api/v1/admin/products/{productId}/files/{metadata.Id}", new { data = ToRecord(metadata) });
    }
    catch (Exception exception)
    {
        logger.LogError(exception, "WEBORA template file upload failed for product {ProductId}.", productId);
        try { await s3.DeleteObjectAsync(bucket, objectPath, CancellationToken.None); } catch { }
        return Results.Problem("تعذر رفع الملف إلى التخزين الخاص حالياً.", statusCode: StatusCodes.Status503ServiceUnavailable);
    }
}).RequireAuthorization("Permission:catalog.write");

admin.MapPost("/support-tickets/{id:guid}/messages", async (Guid id, JsonElement input, ClaimsPrincipal actor, AppDbContext db) =>
{
    var message = input.ValueKind == JsonValueKind.Object ? ReadString(input.GetRawText(), "message") : null;
    if (string.IsNullOrWhiteSpace(message) || message.Length is < 2 or > 4000)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "نص الرد مطلوب بحد أقصى 4000 حرف."));
    var ticket = await db.Records.FirstOrDefaultAsync(x => x.Id == id && x.Resource == "support-tickets" && !x.Archived);
    if (ticket is null) return Results.NotFound(new ApiError("TICKET_NOT_FOUND", "تذكرة الدعم غير موجودة."));
    var payload = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(ticket.Payload) ?? new();
    var messages = new List<object>();
    if (payload.TryGetValue("messages", out var existingMessages) && existingMessages.ValueKind == JsonValueKind.Array)
        messages.AddRange(existingMessages.EnumerateArray().Select(item => (object)item.Clone()));
    messages.Add(new { sender = "admin", message, createdAt = DateTimeOffset.UtcNow });
    payload["messages"] = JsonSerializer.SerializeToElement(messages);
    payload["status"] = JsonSerializer.SerializeToElement("waiting_customer");
    ticket.Payload = JsonSerializer.Serialize(payload);
    ticket.UpdatedAt = DateTimeOffset.UtcNow;
    db.AuditLogs.Add(Audit(actor, "reply", "support-tickets", id.ToString()));
    await db.SaveChangesAsync();
    return Results.Ok(new { data = ToRecord(ticket) });
}).RequireAuthorization("Permission:support.write");

var resources = new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
{
    ["orders"] = ["orders.read"], ["products"] = ["catalog.read"], ["categories"] = ["catalog.read"],
    ["services"] = ["catalog.read"], ["service-requests"] = ["sales.read"], ["contact-messages"] = ["support.read"], ["customers"] = ["customers.read"],
    ["subscriptions"] = ["sales.read"], ["invoices"] = ["sales.read"], ["support-tickets"] = ["support.read"],
    ["content/pages"] = ["content.read"], ["content/articles"] = ["content.read"], ["promotions"] = ["catalog.read"],
    ["hosting/plans"] = ["catalog.read"], ["payments"] = ["sales.read"], ["domains"] = ["sales.read"],
    ["content/banners"] = ["content.read"], ["content/navigation"] = ["content.read"], ["reports"] = ["reports.read"], ["notifications"] = ["support.read"], ["roles"] = ["settings.read"]
};
var writable = new HashSet<string>(["orders", "products", "categories", "services", "service-requests", "contact-messages", "support-tickets", "subscriptions", "invoices", "content/pages", "content/articles", "promotions", "hosting/plans", "content/banners", "content/navigation"], StringComparer.OrdinalIgnoreCase);

foreach (var resource in resources.Keys)
{
    var route = resource;
    admin.MapGet("/" + route, async (HttpRequest request, AppDbContext db, UserManager<IdentityUser> users, RoleManager<IdentityRole> roleManager) =>
    {
        var page = Math.Clamp(int.TryParse(request.Query["page"], out var p) ? p : 1, 1, 100000);
        var size = Math.Clamp(int.TryParse(request.Query["pageSize"], out var s) ? s : 20, 1, 100);
        var search = request.Query["search"].ToString();
        if (string.Equals(route, "roles", StringComparison.OrdinalIgnoreCase))
        {
            var identityRoles = await roleManager.Roles.OrderBy(x => x.Name).ToListAsync();
            var roleRows = new List<object>();
            foreach (var identityRole in identityRoles)
            {
                var claims = await roleManager.GetClaimsAsync(identityRole);
                var members = await users.GetUsersInRoleAsync(identityRole.Name ?? "");
                roleRows.Add(new Dictionary<string, object?>
                {
                    ["id"] = identityRole.Id,
                    ["name"] = identityRole.Name,
                    ["memberCount"] = members.Count,
                    ["permissions"] = claims.Select(x => x.Value).Distinct().OrderBy(x => x).ToArray()
                });
            }
            if (!string.IsNullOrWhiteSpace(search))
                roleRows = roleRows.Where(row => ((Dictionary<string, object?>)row).Values.Any(value => value?.ToString()?.Contains(search, StringComparison.OrdinalIgnoreCase) == true)).ToList();
            return Results.Ok(new { data = roleRows.Skip((page - 1) * size).Take(size).ToArray(), meta = new { page, pageSize = size, total = roleRows.Count } });
        }
        if (string.Equals(route, "customers", StringComparison.OrdinalIgnoreCase))
        {
            var customerUsers = (await users.GetUsersInRoleAsync(CustomerAuthRules.CustomerRole))
                .Where(x => !CustomerAuthRules.IsReservedAdminEmail(x.Email))
                .ToList();
            var profiles = await db.Records.AsNoTracking()
                .Where(x => x.Resource == "customer-profiles" && !x.Archived)
                .ToListAsync();
            var rows = customerUsers.Select(customer =>
            {
                var profile = profiles.FirstOrDefault(x => string.Equals(ReadString(x.Payload, "customerId"), customer.Id, StringComparison.Ordinal));
                return (object)new Dictionary<string, object?>
                {
                    ["id"] = customer.Id,
                    ["name"] = profile is null ? customer.UserName : ReadString(profile.Payload, "name"),
                    ["email"] = customer.Email,
                    ["phone"] = profile is null ? "" : ReadString(profile.Payload, "phone"),
                    ["country"] = profile is null ? "" : ReadString(profile.Payload, "country"),
                    ["emailConfirmed"] = customer.EmailConfirmed,
                    ["lockedOut"] = customer.LockoutEnd.HasValue && customer.LockoutEnd.Value > DateTimeOffset.UtcNow
                };
            }).ToList();
            if (!string.IsNullOrWhiteSpace(search))
                rows = rows.Where(row => ((Dictionary<string, object?>)row).Values.Any(value => value?.ToString()?.Contains(search, StringComparison.OrdinalIgnoreCase) == true)).ToList();
            return Results.Ok(new { data = rows.Skip((page - 1) * size).Take(size).ToArray(), meta = new { page, pageSize = size, total = rows.Count } });
        }
        var query = db.Records.AsNoTracking().Where(x => x.Resource == route && !x.Archived);
        var records = await query.ToListAsync();
        var all = string.Equals(route, "content/banners", StringComparison.OrdinalIgnoreCase)
            ? records.OrderBy(x => ReadInteger(x.Payload, "position") ?? int.MaxValue).ThenBy(x => x.CreatedAt).ToList()
            : records.OrderByDescending(x => x.CreatedAt).ToList();
        if (!string.IsNullOrWhiteSpace(search)) all = all.Where(x => x.Payload.Contains(search, StringComparison.OrdinalIgnoreCase)).ToList();
        return Results.Ok(new { data = all.Skip((page - 1) * size).Take(size).Select(ToRecord).ToArray(), meta = new { page, pageSize = size, total = all.Count } });
    }).RequireAuthorization("Permission:" + resources[route][0]);

    if (writable.Contains(route))
    {
        admin.MapPost("/" + route, async (JsonElement payload, ClaimsPrincipal actor, AppDbContext db) =>
        {
            if (payload.ValueKind != JsonValueKind.Object) return Results.BadRequest(new ApiError("VALIDATION_ERROR", "يجب إرسال كائن JSON."));
            var validationError = await ValidateCatalogPayload(db, route, payload, null);
            if (validationError is not null) return Results.BadRequest(new ApiError("VALIDATION_ERROR", validationError));
            var record = new ResourceRecord { Resource = route, Payload = payload.GetRawText() };
            db.Records.Add(record);
            db.AuditLogs.Add(Audit(actor, "create", route, record.Id.ToString()));
            await db.SaveChangesAsync();
            return Results.Created($"/api/v1/admin/{route}/{record.Id}", new { data = ToRecord(record) });
        }).RequireAuthorization("Permission:" + (route.StartsWith("content/", StringComparison.OrdinalIgnoreCase) ? "content.write" : "catalog.write"));

        admin.MapPatch("/" + route + "/{id:guid}", async (Guid id, JsonElement payload, ClaimsPrincipal actor, AppDbContext db) =>
        {
            var record = await db.Records.FirstOrDefaultAsync(x => x.Id == id && x.Resource == route && !x.Archived);
            if (record is null) return Results.NotFound(new ApiError("NOT_FOUND", "السجل غير موجود."));
            if (payload.ValueKind != JsonValueKind.Object) return Results.BadRequest(new ApiError("VALIDATION_ERROR", "يجب إرسال كائن JSON."));
            var validationError = await ValidateCatalogPayload(db, route, payload, id);
            if (validationError is not null) return Results.BadRequest(new ApiError("VALIDATION_ERROR", validationError));
            var mergedPayload = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(record.Payload) ?? new();
            foreach (var property in payload.EnumerateObject())
                mergedPayload[property.Name] = property.Value.Clone();
            record.Payload = JsonSerializer.Serialize(mergedPayload); record.UpdatedAt = DateTimeOffset.UtcNow;
            db.AuditLogs.Add(Audit(actor, "update", route, id.ToString()));
            await db.SaveChangesAsync();
            return Results.Ok(new { data = ToRecord(record) });
        }).RequireAuthorization("Permission:" + (route.StartsWith("content/", StringComparison.OrdinalIgnoreCase) ? "content.write" : "catalog.write"));

        admin.MapDelete("/" + route + "/{id:guid}", async (Guid id, ClaimsPrincipal actor, AppDbContext db) =>
        {
            var record = await db.Records.FirstOrDefaultAsync(x => x.Id == id && x.Resource == route && !x.Archived);
            if (record is null) return Results.NotFound(new ApiError("NOT_FOUND", "السجل غير موجود."));
            record.Archived = true; record.UpdatedAt = DateTimeOffset.UtcNow;
            db.AuditLogs.Add(Audit(actor, "archive", route, id.ToString()));
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization("Permission:" + (route.StartsWith("content/", StringComparison.OrdinalIgnoreCase) ? "content.write" : "catalog.write"));
    }
}

admin.MapGet("/overview", async (AppDbContext db) =>
{
    var counts = await db.Records.Where(x => !x.Archived).GroupBy(x => x.Resource)
        .Select(g => new { resource = g.Key, total = g.Count() }).ToListAsync();
    return Results.Ok(new { data = counts });
}).RequireAuthorization("Permission:reports.read");
admin.MapGet("/reports/summary", async (AppDbContext db) =>
{
    var reportResources = new[] { "orders", "customers", "service-requests", "subscriptions", "invoices", "payments" };
    var records = await db.Records.AsNoTracking()
        .Where(x => !x.Archived && reportResources.Contains(x.Resource))
        .ToListAsync();
    var rows = reportResources.Select(resource => (object)new
    {
        metric = resource,
        value = records.Count(x => x.Resource == resource)
    }).ToList();
    decimal paidRevenue = 0;
    foreach (var payment in records.Where(x => x.Resource == "payments"))
    {
        try
        {
            using var document = JsonDocument.Parse(payment.Payload);
            var root = document.RootElement;
            var status = root.TryGetProperty("status", out var statusValue) ? statusValue.GetString() : null;
            if (!string.Equals(status, "paid", StringComparison.OrdinalIgnoreCase)
                && !string.Equals(status, "succeeded", StringComparison.OrdinalIgnoreCase)
                && !string.Equals(status, "confirmed", StringComparison.OrdinalIgnoreCase))
                continue;
            if (root.TryGetProperty("amount", out var amount) && amount.TryGetDecimal(out var amountValue)) paidRevenue += amountValue;
            else if (root.TryGetProperty("total", out var total) && total.TryGetDecimal(out var totalValue)) paidRevenue += totalValue;
        }
        catch (JsonException) { }
    }
    rows.Add(new { metric = "confirmed-payment-total", value = paidRevenue });
    return Results.Ok(new { data = rows, meta = new { total = rows.Count, generatedAt = DateTimeOffset.UtcNow } });
}).RequireAuthorization("Permission:reports.read");

admin.MapPost("/notifications/broadcast", async (JsonElement input, ClaimsPrincipal actor, UserManager<IdentityUser> users, AppDbContext db) =>
{
    var title = input.ValueKind == JsonValueKind.Object && input.TryGetProperty("title", out var titleValue) ? titleValue.GetString()?.Trim() : null;
    var message = input.ValueKind == JsonValueKind.Object && input.TryGetProperty("message", out var messageValue) ? messageValue.GetString()?.Trim() : null;
    if (string.IsNullOrWhiteSpace(title) || title.Length > 120 || string.IsNullOrWhiteSpace(message) || message.Length > 2000) return (IResult)Results.BadRequest(new ApiError("VALIDATION_ERROR", "العنوان مطلوب بحد أقصى 120 حرفاً، ونص الإشعار مطلوب بحد أقصى 2000 حرف."));
    var customers = (await users.GetUsersInRoleAsync(CustomerAuthRules.CustomerRole)).Where(x => !CustomerAuthRules.IsReservedAdminEmail(x.Email)).ToList();
    var now = DateTimeOffset.UtcNow;
    foreach (var customer in customers) db.Records.Add(new ResourceRecord { Resource = "customer-notifications", Payload = JsonSerializer.Serialize(new { customerId = customer.Id, title, message, type = "broadcast", isRead = false, createdAt = now }) });
    db.AuditLogs.Add(Audit(actor, "broadcast", "customer-notifications", customers.Count.ToString()));
    await db.SaveChangesAsync();
    return (IResult)Results.Ok(new { data = new { sent = customers.Count, message = "تم إرسال الإشعار داخل الموقع إلى حسابات العملاء." } });
}).RequireAuthorization("Permission:support.write");
admin.MapPost("/notifications/{id:guid}/read", async (Guid id, AppDbContext db, ClaimsPrincipal actor) =>
{
    var notification = await db.Records.FirstOrDefaultAsync(x => x.Id == id && x.Resource == "notifications" && !x.Archived);
    if (notification is null) return Results.NotFound(new ApiError("NOT_FOUND", "الإشعار غير موجود."));
    try
    {
        using var document = JsonDocument.Parse(notification.Payload);
        var payload = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(notification.Payload) ?? new();
        payload["isRead"] = JsonSerializer.SerializeToElement(true);
        notification.Payload = JsonSerializer.Serialize(payload);
        notification.UpdatedAt = DateTimeOffset.UtcNow;
        db.AuditLogs.Add(Audit(actor, "mark-read", "notifications", id.ToString()));
        await db.SaveChangesAsync();
        return Results.Ok(new { data = ToRecord(notification) });
    }
    catch (JsonException)
    {
        return Results.BadRequest(new ApiError("INVALID_NOTIFICATION", "تعذر قراءة بيانات الإشعار."));
    }
}).RequireAuthorization("Permission:support.read");

admin.MapGet("/audit-logs", async (HttpRequest request, AppDbContext db) =>
{
    var page = Math.Clamp(int.TryParse(request.Query["page"], out var p) ? p : 1, 1, 100000);
    var size = Math.Clamp(int.TryParse(request.Query["pageSize"], out var s) ? s : 20, 1, 100);
    var query = db.AuditLogs.AsNoTracking().OrderByDescending(x => x.CreatedAt);
    var total = await query.CountAsync();
    var data = await query.Skip((page - 1) * size).Take(size).Select(x => new { id = x.Id, actorId = x.ActorId, action = x.Action, resource = x.Resource, resourceId = x.ResourceId, createdAt = x.CreatedAt }).ToListAsync();
    return Results.Ok(new { data, meta = new { page, pageSize = size, total } });
}).RequireAuthorization("Permission:audit.read");
admin.MapGet("/settings/store", async (AppDbContext db) =>
{
    var item = await db.Records.FirstOrDefaultAsync(x => x.Resource == "settings/store" && !x.Archived);
    return Results.Ok(new { data = item is null ? (object)new { } : JsonSerializer.Deserialize<JsonElement>(item.Payload) });
}).RequireAuthorization("Permission:settings.read");
admin.MapPut("/settings/store", async (JsonElement payload, ClaimsPrincipal actor, AppDbContext db) =>
{
    if (payload.ValueKind != JsonValueKind.Object)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "إعدادات المتجر غير صالحة."));
    var raw = payload.GetRawText();
    var storeName = ReadString(raw, "storeName");
    var whatsapp = ReadString(raw, "whatsapp")?.Replace(" ", "").Replace("-", "").Replace("+", "");
    var supportEmail = ReadString(raw, "supportEmail");
    var locale = ReadString(raw, "locale");
    var currency = ReadString(raw, "currency");
    if (string.IsNullOrWhiteSpace(storeName) || storeName.Length > 80
        || whatsapp is null || !System.Text.RegularExpressions.Regex.IsMatch(whatsapp, "^[0-9]{8,15}$")
        || (!string.IsNullOrWhiteSpace(supportEmail) && (supportEmail.Length > 254 || !System.Net.Mail.MailAddress.TryCreate(supportEmail, out _)))
        || locale is not ("ar" or "en") || currency != "SAR")
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "تحقق من اسم المتجر ورقم واتساب وبريد الدعم واللغة والعملة."));
    foreach (var key in new[] { "tagline", "taglineEn", "announcement", "announcementEn", "footerDescription", "footerDescriptionEn" })
        if (ReadString(raw, key) is { Length: > 240 })
            return Results.BadRequest(new ApiError("VALIDATION_ERROR", "أحد النصوص التعريفية يتجاوز 240 حرفاً."));
    var item = await db.Records.FirstOrDefaultAsync(x => x.Resource == "settings/store" && !x.Archived);
    if (item is null) { item = new ResourceRecord { Resource = "settings/store" }; db.Records.Add(item); }
    var normalizedSettings = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(raw) ?? new();
    normalizedSettings["whatsapp"] = JsonSerializer.SerializeToElement(whatsapp);
    item.Payload = JsonSerializer.Serialize(normalizedSettings); item.UpdatedAt = DateTimeOffset.UtcNow;
    db.AuditLogs.Add(Audit(actor, "update", "settings/store", item.Id.ToString()));
    await db.SaveChangesAsync();
    return Results.Ok(new { data = JsonSerializer.Deserialize<JsonElement>(item.Payload) });
}).RequireAuthorization("Permission:settings.write");


// One-time administrator password recovery. Disabled unless a high-entropy secret is configured.
app.MapPost("/api/v1/admin/auth/recover", async (HttpRequest request, AdminPasswordRecovery input, IConfiguration configuration, UserManager<IdentityUser> users) =>
{
    var configuredToken = configuration["ADMIN_PASSWORD_RECOVERY_TOKEN"];
    var suppliedToken = request.Headers["X-WEBORA-Recovery-Token"].ToString();
    if (string.IsNullOrWhiteSpace(configuredToken) || configuredToken.Length < 32 || string.IsNullOrEmpty(suppliedToken))
        return (IResult)Results.NotFound();

    var expectedHash = SHA256.HashData(Encoding.UTF8.GetBytes(configuredToken));
    var suppliedHash = SHA256.HashData(Encoding.UTF8.GetBytes(suppliedToken));
    if (!CryptographicOperations.FixedTimeEquals(expectedHash, suppliedHash))
        return Results.Unauthorized();

    if (string.IsNullOrWhiteSpace(input.Email) || string.IsNullOrWhiteSpace(input.NewPassword))
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "البريد الإلكتروني وكلمة المرور الجديدة مطلوبان."));

    if (!string.Equals(input.Email.Trim(), RolePermissions.SoleAdminEmail, StringComparison.OrdinalIgnoreCase))
        return Results.NotFound(new ApiError("ADMIN_NOT_FOUND", "حساب الإدارة غير موجود."));

    var user = await users.FindByEmailAsync(RolePermissions.SoleAdminEmail);
    if (user is null || !await users.IsInRoleAsync(user, RolePermissions.SoleAdminRole))
        return Results.NotFound(new ApiError("ADMIN_NOT_FOUND", "حساب الإدارة غير موجود."));

    const string recoveryProvider = "WEBORA.AdminRecovery";
    const string consumedTokenName = "RecoveryTokenConsumed";
    if (await users.GetAuthenticationTokenAsync(user, recoveryProvider, consumedTokenName) == "true")
        return Results.Conflict(new ApiError("RECOVERY_ALREADY_USED", "رمز الاستعادة استُخدم مسبقاً."));

    var resetToken = await users.GeneratePasswordResetTokenAsync(user);
    var reset = await users.ResetPasswordAsync(user, resetToken, input.NewPassword);
    if (!reset.Succeeded)
        return Results.ValidationProblem(reset.Errors.ToDictionary(e => e.Code, e => new[] { e.Description }));

    var consumed = await users.SetAuthenticationTokenAsync(user, recoveryProvider, consumedTokenName, "true");
    if (!consumed.Succeeded)
        return Results.Problem("تم تغيير كلمة المرور، لكن تعذر تسجيل استهلاك رمز الاستعادة. أوقف ADMIN_PASSWORD_RECOVERY_TOKEN فوراً في Render.");
    return Results.Ok(new { status = "password_reset", message = "تم تحديث كلمة مرور المدير. أزل ADMIN_PASSWORD_RECOVERY_TOKEN من إعدادات Render الآن." });
}).AllowAnonymous();

app.MapFallback(async context =>
{
    if (context.Request.Path.StartsWithSegments("/api"))
    {
        context.Response.StatusCode = StatusCodes.Status404NotFound;
        return;
    }

    var webRoot = app.Environment.WebRootPath ?? Path.Combine(app.Environment.ContentRootPath, "wwwroot");
    var indexPath = Path.Combine(webRoot, "index.html");
    if (!File.Exists(indexPath))
    {
        context.Response.StatusCode = StatusCodes.Status404NotFound;
        return;
    }

    context.Response.ContentType = "text/html; charset=utf-8";
    await context.Response.SendFileAsync(indexPath);
});

app.Run();


static bool PayloadBoolean(string payload, string property)
{
    try { using var document = JsonDocument.Parse(payload); return document.RootElement.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.True; }
    catch (JsonException) { return false; }
}

static decimal? ReadDecimal(string payload, string property)
{
    try
    {
        using var document = JsonDocument.Parse(payload);
        return document.RootElement.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.Number
            && value.TryGetDecimal(out var number) ? number : null;
    }
    catch (JsonException) { return null; }
}

static int? ReadInteger(string payload, string property)
{
    try
    {
        using var document = JsonDocument.Parse(payload);
        return document.RootElement.TryGetProperty(property, out var value) && value.TryGetInt32(out var number)
            ? number : null;
    }
    catch (JsonException) { return null; }
}

static bool IsWithinPublicationWindow(string payload, DateTimeOffset now)
{
    var startsAt = ReadDateTimeOffset(payload, "startsAt");
    var endsAt = ReadDateTimeOffset(payload, "endsAt");
    return (!startsAt.HasValue || startsAt.Value <= now)
        && (!endsAt.HasValue || endsAt.Value >= now);
}

static DateTimeOffset? ReadDateTimeOffset(string payload, string property)
{
    try
    {
        using var document = JsonDocument.Parse(payload);
        return document.RootElement.TryGetProperty(property, out var value)
            && value.ValueKind == JsonValueKind.String
            && DateTimeOffset.TryParse(value.GetString(), out var parsed)
                ? parsed : null;
    }
    catch (JsonException) { return null; }
}

static bool IsPublished(string payload)
{
    var status = ReadString(payload, "status");
    return string.Equals(status, "published", StringComparison.OrdinalIgnoreCase)
        || string.Equals(status, "active", StringComparison.OrdinalIgnoreCase);
}

static string? ReadString(string payload, string property)
{
    try
    {
        using var document = JsonDocument.Parse(payload);
        return document.RootElement.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()?.Trim() : null;
    }
    catch (JsonException) { return null; }
}

static bool IsOwnedByCustomer(string payload, string userId, string? email)
{
    try
    {
        using var document = JsonDocument.Parse(payload);
        var root = document.RootElement;
        if (root.ValueKind != JsonValueKind.Object) return false;
        if (Matches(root, "customerId", userId) || Matches(root, "userId", userId)
            || Matches(root, "accountId", userId)) return true;
        if (!string.IsNullOrWhiteSpace(email)
            && (Matches(root, "customerEmail", email) || Matches(root, "email", email))) return true;
        if (TryProperty(root, "customer", out var customer) && customer.ValueKind == JsonValueKind.Object)
        {
            if (Matches(customer, "id", userId) || (!string.IsNullOrWhiteSpace(email) && Matches(customer, "email", email)))
                return true;
        }
        return false;
    }
    catch (JsonException) { return false; }
}

static bool Matches(JsonElement element, string property, string expected)
{
    return TryProperty(element, property, out var value)
        && value.ValueKind == JsonValueKind.String
        && string.Equals(value.GetString()?.Trim(), expected, StringComparison.OrdinalIgnoreCase);
}

static bool TryProperty(JsonElement element, string property, out JsonElement value)
{
    foreach (var item in element.EnumerateObject())
    {
        if (string.Equals(item.Name, property, StringComparison.OrdinalIgnoreCase))
        {
            value = item.Value;
            return true;
        }
    }
    value = default;
    return false;
}

static object ToCustomerOrder(ResourceRecord record, bool includeDetails = false)
{
    using var document = JsonDocument.Parse(record.Payload);
    var root = document.RootElement;
    JsonElement Get(string key) => TryProperty(root, key, out var value) ? value : default;
    string? Text(string key) => Get(key).ValueKind == JsonValueKind.String ? Get(key).GetString() : null;
    decimal? Amount(string key) => Get(key).ValueKind == JsonValueKind.Number && Get(key).TryGetDecimal(out var value) ? value : null;
    var items = Get("items");
    object[] safeItems = items.ValueKind == JsonValueKind.Array
        ? items.EnumerateArray().Where(item => item.ValueKind == JsonValueKind.Object).Select(item => (object)new
        {
            name = TryProperty(item, "name", out var name) && name.ValueKind == JsonValueKind.String ? name.GetString() : "منتج",
            quantity = TryProperty(item, "quantity", out var quantity) && quantity.TryGetInt32(out var q) ? q : 1,
            unitPrice = TryProperty(item, "unitPrice", out var unitPrice) && unitPrice.ValueKind == JsonValueKind.Number ? unitPrice.GetDecimal() : (decimal?)null,
            total = TryProperty(item, "total", out var lineTotal) && lineTotal.ValueKind == JsonValueKind.Number ? lineTotal.GetDecimal() : (decimal?)null
        }).ToArray()
        : Array.Empty<object>();
    var result = new Dictionary<string, object?>
    {
        ["id"] = record.Id,
        ["orderNumber"] = Text("orderNumber") ?? Text("number") ?? record.Id.ToString("N")[..8].ToUpperInvariant(),
        ["createdAt"] = record.CreatedAt,
        ["status"] = Text("status") ?? "pending_payment",
        ["paymentStatus"] = Text("paymentStatus") ?? "pending",
        ["currency"] = Text("currency") ?? "SAR",
        ["total"] = Amount("total") ?? Amount("amount"),
        ["itemsCount"] = items.ValueKind == JsonValueKind.Array ? items.GetArrayLength() : 0,
        ["items"] = safeItems
    };
    if (includeDetails)
    {
        result["subtotal"] = Amount("subtotal");
        result["discount"] = Amount("discount");
        result["customerName"] = Text("customerName");
        result["notes"] = Text("notes");
        result["fulfillmentStatus"] = Text("fulfillmentStatus");
        result["updatedAt"] = record.UpdatedAt;
    }
    return result;
}

static async Task<string?> ValidateCatalogPayload(AppDbContext db, string resource, JsonElement payload, Guid? currentId)
{
    if (resource == "content/banners")
    {
        var raw = payload.GetRawText();
        foreach (var key in new[] { "title", "titleEn", "accent", "accentEn", "primaryLabel", "primaryLabelEn", "primaryTarget" })
        {
            if (string.IsNullOrWhiteSpace(ReadString(raw, key)))
                return "العنوان والنص المميز ونص الزر الأساسي والوجهة مطلوبة بالعربية والإنجليزية.";
        }

        var allowedTargets = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            { "home", "templates", "services", "hosting", "about", "contact", "faq", "blog" };
        if (!allowedTargets.Contains(ReadString(raw, "primaryTarget") ?? ""))
            return "وجهة الزر الأساسي غير مسموح بها.";
        var secondaryLabel = ReadString(raw, "secondaryLabel");
        var secondaryTarget = ReadString(raw, "secondaryTarget");
        if (!string.IsNullOrWhiteSpace(secondaryLabel) && !allowedTargets.Contains(secondaryTarget ?? ""))
            return "يجب اختيار وجهة صالحة للزر الثانوي.";

        var position = ReadInteger(raw, "position");
        if (!position.HasValue || position.Value < 1)
            return "ترتيب الشريحة يجب أن يكون رقماً صحيحاً يبدأ من 1.";

        var status = ReadString(raw, "status");
        if (status is not ("active" or "draft" or "published"))
            return "حالة البنر يجب أن تكون منشوراً أو مسودة.";

        var startsAtText = ReadString(raw, "startsAt");
        var endsAtText = ReadString(raw, "endsAt");
        if (!string.IsNullOrWhiteSpace(startsAtText) && !DateTimeOffset.TryParse(startsAtText, out _))
            return "موعد بداية العرض غير صالح.";
        if (!string.IsNullOrWhiteSpace(endsAtText) && !DateTimeOffset.TryParse(endsAtText, out _))
            return "موعد انتهاء العرض غير صالح.";
        if (!string.IsNullOrWhiteSpace(startsAtText) && !string.IsNullOrWhiteSpace(endsAtText)
            && DateTimeOffset.TryParse(startsAtText, out var start) && DateTimeOffset.TryParse(endsAtText, out var end)
            && end <= start)
            return "موعد انتهاء البنر يجب أن يكون بعد موعد بدايته.";

        foreach (var key in new[] { "title", "titleEn", "accent", "accentEn", "eyebrow", "eyebrowEn", "primaryLabel", "primaryLabelEn", "secondaryLabel", "secondaryLabelEn" })
        {
            var value = ReadString(raw, key);
            if (value is { Length: > 180 }) return "أحد حقول عنوان البنر أو الأزرار يتجاوز 180 حرفاً.";
        }
        foreach (var key in new[] { "description", "descriptionEn", "note", "noteEn" })
        {
            var value = ReadString(raw, key);
            if (value is { Length: > 1600 }) return "الوصف أو النص السفلي يتجاوز 1600 حرف.";
        }
        var imageUrl = ReadString(raw, "imageUrl");
        if (!string.IsNullOrWhiteSpace(imageUrl)
            && !imageUrl.StartsWith("/api/v1/content/banner-images/", StringComparison.Ordinal)
            && !(Uri.TryCreate(imageUrl, UriKind.Absolute, out var imageUri) && imageUri.Scheme == Uri.UriSchemeHttps))
            return "رابط صورة البنر يجب أن يكون صورة مرفوعة إلى WEBORA أو رابط HTTPS.";

        return null;
    }

    if (resource == "subscriptions")
    {
        var subscriptionStatus = ReadString(payload.GetRawText(), "status");
        var billingCycle = ReadString(payload.GetRawText(), "billingCycle");
        var subscriptionPrice = ReadDecimal(payload.GetRawText(), "price");
        if (string.IsNullOrWhiteSpace(ReadString(payload.GetRawText(), "customerId"))
            || string.IsNullOrWhiteSpace(ReadString(payload.GetRawText(), "planSlug"))
            || string.IsNullOrWhiteSpace(ReadString(payload.GetRawText(), "planName"))
            || subscriptionStatus is not ("pending_payment" or "active" or "suspended" or "cancelled" or "expired")
            || billingCycle is not ("monthly" or "annual")
            || !subscriptionPrice.HasValue || subscriptionPrice.Value < 0)
            return "تحقق من بيانات الاشتراك والعميل والباقة والسعر والحالة.";
        return null;
    }

    if (resource == "invoices")
    {
        var invoiceNumber = ReadString(payload.GetRawText(), "invoiceNumber")?.Trim();
        var invoiceStatus = ReadString(payload.GetRawText(), "status");
        var invoiceTotal = ReadDecimal(payload.GetRawText(), "total");
        if (string.IsNullOrWhiteSpace(invoiceNumber) || invoiceNumber.Length > 80
            || string.IsNullOrWhiteSpace(ReadString(payload.GetRawText(), "customerId"))
            || !invoiceTotal.HasValue || invoiceTotal.Value < 0
            || invoiceStatus is not ("draft" or "issued" or "paid" or "overdue" or "void" or "refunded"))
            return "تحقق من رقم الفاتورة والعميل والإجمالي والحالة.";
        var invoiceRecords = await db.Records.AsNoTracking()
            .Where(x => x.Resource == resource && !x.Archived && (!currentId.HasValue || x.Id != currentId.Value))
            .ToListAsync();
        if (invoiceRecords.Any(x => string.Equals(ReadString(x.Payload, "invoiceNumber"), invoiceNumber, StringComparison.OrdinalIgnoreCase)))
            return "رقم الفاتورة مستخدم مسبقاً.";
        return null;
    }

    if (resource == "support-tickets")
    {
        var ticketStatus = ReadString(payload.GetRawText(), "status");
        var ticketPriority = ReadString(payload.GetRawText(), "priority");
        var allowedTicketStatuses = new HashSet<string>(["open", "in_progress", "waiting_customer", "resolved", "closed"], StringComparer.OrdinalIgnoreCase);
        var allowedTicketPriorities = new HashSet<string>(["low", "normal", "high", "urgent"], StringComparer.OrdinalIgnoreCase);
        if (ticketStatus is not null && !allowedTicketStatuses.Contains(ticketStatus))
            return "حالة تذكرة الدعم غير صالحة.";
        if (ticketPriority is not null && !allowedTicketPriorities.Contains(ticketPriority))
            return "أولوية تذكرة الدعم غير صالحة.";
        return null;
    }

    if (resource == "orders")
    {
        var orderStatus = ReadString(payload.GetRawText(), "status");
        var paymentStatus = ReadString(payload.GetRawText(), "paymentStatus");
        var fulfillmentStatus = ReadString(payload.GetRawText(), "fulfillmentStatus");
        var allowedOrderStatuses = new HashSet<string>(["pending_payment", "confirmed", "processing", "completed", "cancelled", "refunded"], StringComparer.OrdinalIgnoreCase);
        var allowedPaymentStatuses = new HashSet<string>(["not_started", "pending", "paid", "failed", "refunded"], StringComparer.OrdinalIgnoreCase);
        var allowedFulfillmentStatuses = new HashSet<string>(["unfulfilled", "processing", "fulfilled", "cancelled"], StringComparer.OrdinalIgnoreCase);
        if (orderStatus is not null && !allowedOrderStatuses.Contains(orderStatus))
            return "حالة الطلب غير صالحة.";
        if (paymentStatus is not null && !allowedPaymentStatuses.Contains(paymentStatus))
            return "حالة الدفع غير صالحة.";
        if (fulfillmentStatus is not null && !allowedFulfillmentStatuses.Contains(fulfillmentStatus))
            return "حالة تنفيذ الطلب غير صالحة.";
        return null;
    }

    if (resource is "service-requests" or "contact-messages")
    {
        var workflowStatus = ReadString(payload.GetRawText(), "status");
        var allowedStatuses = resource == "service-requests"
            ? new HashSet<string>(["new", "under_review", "quoted", "accepted", "rejected", "closed"], StringComparer.OrdinalIgnoreCase)
            : new HashSet<string>(["new", "read", "replied", "closed"], StringComparer.OrdinalIgnoreCase);
        if (string.IsNullOrWhiteSpace(workflowStatus) || !allowedStatuses.Contains(workflowStatus))
            return "حالة السجل غير صالحة.";
        return null;
    }

    if (resource == "content/navigation")
    {
        var navigationTarget = ReadString(payload.GetRawText(), "target");
        var navigationPlacement = ReadString(payload.GetRawText(), "placement");
        var allowedNavigationTargets = new HashSet<string>(["home", "templates", "services", "hosting", "about", "contact", "faq", "blog", "privacy", "terms", "licenses", "refunds"], StringComparer.OrdinalIgnoreCase);
        if (string.IsNullOrWhiteSpace(ReadString(payload.GetRawText(), "label"))
            || string.IsNullOrWhiteSpace(ReadString(payload.GetRawText(), "labelEn")))
            return "اسم الرابط بالعربية والإنجليزية مطلوب.";
        if (string.IsNullOrWhiteSpace(navigationTarget) || !allowedNavigationTargets.Contains(navigationTarget))
            return "وجهة رابط التنقل غير مسموح بها.";
        if (navigationPlacement is not ("main" or "footer" or "mobile"))
            return "مكان الرابط يجب أن يكون القائمة الرئيسية أو التذييل.";
        var navigationPosition = ReadInteger(payload.GetRawText(), "position");
        if (!navigationPosition.HasValue || navigationPosition.Value < 1)
            return "ترتيب الرابط يجب أن يبدأ من 1.";
        var navigationStatus = ReadString(payload.GetRawText(), "status");
        if (navigationStatus is not ("active" or "draft" or "published"))
            return "حالة الرابط غير صالحة.";
        var navigationRecords = await db.Records.AsNoTracking()
            .Where(x => x.Resource == resource && !x.Archived && (!currentId.HasValue || x.Id != currentId.Value))
            .ToListAsync();
        if (navigationRecords.Any(x =>
            string.Equals(ReadString(x.Payload, "target"), navigationTarget, StringComparison.OrdinalIgnoreCase)
            && string.Equals(ReadString(x.Payload, "placement"), navigationPlacement, StringComparison.OrdinalIgnoreCase)))
            return "وجهة الرابط موجودة مسبقاً في هذا الموضع.";
        return null;
    }

    if (resource is "content/pages" or "content/articles")
    {
        var contentRaw = payload.GetRawText();
        var contentSlug = ReadString(contentRaw, "slug")?.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(contentSlug) || !System.Text.RegularExpressions.Regex.IsMatch(contentSlug, "^[a-z0-9]+(?:-[a-z0-9]+)*$"))
            return "معرّف المحتوى مطلوب ويجب أن يتكون من أحرف إنجليزية صغيرة وأرقام وشرطات فقط.";
        if (string.IsNullOrWhiteSpace(ReadString(contentRaw, "title")) || string.IsNullOrWhiteSpace(ReadString(contentRaw, "titleEn")))
            return "العنوان بالعربية والإنجليزية مطلوب.";
        var contentStatus = ReadString(contentRaw, "status");
        if (contentStatus is not ("active" or "draft" or "published"))
            return "حالة المحتوى يجب أن تكون منشوراً أو مسودة.";
        var contentRecords = await db.Records.AsNoTracking()
            .Where(x => x.Resource == resource && !x.Archived && (!currentId.HasValue || x.Id != currentId.Value))
            .ToListAsync();
        if (contentRecords.Any(x => string.Equals(ReadString(x.Payload, "slug"), contentSlug, StringComparison.OrdinalIgnoreCase)))
            return "معرّف المحتوى مستخدم مسبقاً.";
        return null;
    }

    if (resource is "services" or "hosting/plans")
    {
        var raw = payload.GetRawText();
        var managedSlug = ReadString(raw, "slug")?.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(managedSlug) || !System.Text.RegularExpressions.Regex.IsMatch(managedSlug, "^[a-z0-9]+(?:-[a-z0-9]+)*$"))
            return "المعرّف مطلوب ويجب أن يتكون من أحرف إنجليزية صغيرة وأرقام وشرطات فقط.";
        var managedRecords = await db.Records.AsNoTracking()
            .Where(x => x.Resource == resource && !x.Archived && (!currentId.HasValue || x.Id != currentId.Value))
            .ToListAsync();
        if (managedRecords.Any(x => string.Equals(ReadString(x.Payload, "slug"), managedSlug, StringComparison.OrdinalIgnoreCase)))
            return "المعرّف مستخدم مسبقاً.";
        if (string.IsNullOrWhiteSpace(ReadString(raw, "name")) || string.IsNullOrWhiteSpace(ReadString(raw, "nameEn")))
            return "الاسم بالعربية والإنجليزية مطلوب.";
        var status = ReadString(raw, "status");
        if (status is not ("active" or "draft" or "published"))
            return "حالة السجل يجب أن تكون منشوراً أو مسودة.";
        if (resource == "services"
            && (!payload.TryGetProperty("startingPrice", out var startingPrice) || startingPrice.ValueKind != JsonValueKind.Number
                || !startingPrice.TryGetDecimal(out var servicePrice) || servicePrice < 0))
            return "السعر الابتدائي للخدمة مطلوب ويجب ألا يكون سالباً.";
        if (resource == "hosting/plans")
        {
            foreach (var key in new[] { "monthlyPrice", "annualPrice" })
                if (!payload.TryGetProperty(key, out var price) || price.ValueKind != JsonValueKind.Number
                    || !price.TryGetDecimal(out var amount) || amount < 0)
                    return "السعر الشهري والسنوي مطلوبان ويجب ألا يكونا سالبين.";
            foreach (var key in new[] { "features", "enFeatures" })
                if (!payload.TryGetProperty(key, out var features) || features.ValueKind != JsonValueKind.Array)
                    return "مميزات الباقة يجب أن تكون قائمة.";
        }
        return null;
    }

    if (resource is not ("products" or "categories")) return null;
    var name = payload.TryGetProperty("name", out var nameValue) && nameValue.ValueKind == JsonValueKind.String
        ? nameValue.GetString()?.Trim() : null;
    var slug = payload.TryGetProperty("slug", out var slugValue) && slugValue.ValueKind == JsonValueKind.String
        ? slugValue.GetString()?.Trim().ToLowerInvariant() : null;
    if (string.IsNullOrWhiteSpace(name)) return "اسم السجل مطلوب.";
    if (string.IsNullOrWhiteSpace(slug) || !System.Text.RegularExpressions.Regex.IsMatch(slug, "^[a-z0-9]+(?:-[a-z0-9]+)*$"))
        return "الرابط المختصر مطلوب ويجب أن يتكون من أحرف إنجليزية صغيرة وأرقام وشرطات فقط.";

    var existing = await db.Records.AsNoTracking()
        .Where(x => x.Resource == resource && !x.Archived && (!currentId.HasValue || x.Id != currentId.Value))
        .ToListAsync();
    if (existing.Any(x => string.Equals(ReadString(x.Payload, "slug"), slug, StringComparison.OrdinalIgnoreCase)))
        return "الرابط المختصر مستخدم مسبقاً.";

    if (resource == "products")
    {
        if (!payload.TryGetProperty("price", out var price) || price.ValueKind != JsonValueKind.Number
            || !price.TryGetDecimal(out var amount) || amount <= 0)
            return "سعر المنتج يجب أن يكون رقماً أكبر من صفر.";
        var categoryId = payload.TryGetProperty("categoryId", out var categoryValue) && categoryValue.ValueKind == JsonValueKind.String
            ? categoryValue.GetString() : null;
        if (!Guid.TryParse(categoryId, out var categoryGuid))
            return "يجب اختيار تصنيف صالح للمنتج.";
        var category = await db.Records.AsNoTracking().FirstOrDefaultAsync(x =>
            x.Id == categoryGuid && x.Resource == "categories" && !x.Archived);
        if (category is null) return "التصنيف المحدد غير موجود.";
        if (payload.TryGetProperty("stockQuantity", out var stock) && stock.ValueKind != JsonValueKind.Null
            && (stock.ValueKind != JsonValueKind.Number || !stock.TryGetInt32(out var quantity) || quantity < 0))
            return "الكمية المتاحة يجب أن تكون صفراً أو رقماً صحيحاً موجباً.";
    }
    return null;
}

static object ToRecord(ResourceRecord record)
{
    var fields = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(record.Payload) ?? new();
    var result = new Dictionary<string, object?> { ["id"] = record.Id, ["createdAt"] = record.CreatedAt, ["updatedAt"] = record.UpdatedAt };
    foreach (var field in fields) result[field.Key] = field.Value;
    return result;
}
static AuditLog Audit(ClaimsPrincipal actor, string action, string resource, string id) => new()
{
    ActorId = actor.FindFirstValue(ClaimTypes.NameIdentifier) ?? "unknown",
    Action = action, Resource = resource, ResourceId = id, CreatedAt = DateTimeOffset.UtcNow
};

record LoginRequest(string Email, string Password);
record CustomerRegisterRequest(string Name, string Email, string Password);
record AdminPasswordRecovery(string Email, string NewPassword);
record ApiError(string Code, string Message);
