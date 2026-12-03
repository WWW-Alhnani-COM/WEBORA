using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Webora.Api;

var builder = WebApplication.CreateBuilder(args);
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
    o.Cookie.SameSite = SameSiteMode.Strict;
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
    if (HttpMethods.IsPost(context.Request.Method) || HttpMethods.IsPut(context.Request.Method) || HttpMethods.IsPatch(context.Request.Method) || HttpMethods.IsDelete(context.Request.Method))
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


// Public, database-backed storefront content. Draft and archived records are never exposed.
app.MapGet("/api/v1/services", async (AppDbContext db) =>
{
    var records = await db.Records.AsNoTracking().Where(x => x.Resource == "services" && !x.Archived).ToListAsync();
    var data = records.Where(x => IsPublished(x.Payload) && IsWithinPublicationWindow(x.Payload, DateTimeOffset.UtcNow))
        .OrderBy(x => ReadInteger(x.Payload, "position") ?? int.MaxValue).ThenBy(x => x.CreatedAt)
        .Select(x => new
        {
            id = ReadString(x.Payload, "slug") ?? x.Id.ToString(),
            title = ReadString(x.Payload, "name") ?? "",
            en = ReadString(x.Payload, "nameEn") ?? ReadString(x.Payload, "name") ?? "",
            desc = ReadString(x.Payload, "description") ?? "",
            enDesc = ReadString(x.Payload, "descriptionEn") ?? ReadString(x.Payload, "description") ?? "",
            price = ReadString(x.Payload, "priceLabel") ?? ("يبدأ من " + (ReadDecimal(x.Payload, "startingPrice")?.ToString("N0") ?? "0") + " ر.س"),
            priceEn = ReadString(x.Payload, "priceLabelEn") ?? ("From SAR " + (ReadDecimal(x.Payload, "startingPrice")?.ToString("N0") ?? "0"))
        }).ToArray();
    return Results.Ok(new { data, meta = new { total = data.Length } });
});

app.MapGet("/api/v1/hosting/plans", async (AppDbContext db) =>
{
    var records = await db.Records.AsNoTracking().Where(x => x.Resource == "hosting/plans" && !x.Archived).ToListAsync();
    var data = records.Where(x => IsPublished(x.Payload) && IsWithinPublicationWindow(x.Payload, DateTimeOffset.UtcNow))
        .OrderBy(x => ReadInteger(x.Payload, "position") ?? int.MaxValue).ThenBy(x => x.CreatedAt)
        .Select(x => new
        {
            id = ReadString(x.Payload, "slug") ?? x.Id.ToString(),
            name = ReadString(x.Payload, "name") ?? "",
            en = ReadString(x.Payload, "nameEn") ?? ReadString(x.Payload, "name") ?? "",
            price = ReadDecimal(x.Payload, "monthlyPrice") ?? 0,
            annualPrice = ReadDecimal(x.Payload, "annualPrice") ?? 0,
            period = "شهرياً",
            enPeriod = "monthly",
            features = ReadStringList(x.Payload, "features"),
            enFeatures = ReadStringList(x.Payload, "featuresEn"),
            featured = PayloadBoolean(x.Payload, "featured")
        }).ToArray();
    return Results.Ok(new { data, meta = new { total = data.Length } });
});

app.MapGet("/api/v1/content/pages/{slug}", async (string slug, AppDbContext db) =>
{
    var records = await db.Records.AsNoTracking().Where(x => x.Resource == "content/pages" && !x.Archived).ToListAsync();
    var page = records.FirstOrDefault(x => string.Equals(ReadString(x.Payload, "slug"), slug, StringComparison.OrdinalIgnoreCase)
        && IsPublished(x.Payload) && IsWithinPublicationWindow(x.Payload, DateTimeOffset.UtcNow));
    return page is null ? Results.NotFound(new ApiError("NOT_FOUND", "الصفحة غير متاحة.")) : Results.Ok(new { data = ToRecord(page) });
});

app.MapGet("/api/v1/content/articles", async (AppDbContext db) =>
{
    var records = await db.Records.AsNoTracking().Where(x => x.Resource == "content/articles" && !x.Archived).ToListAsync();
    var data = records.Where(x => IsPublished(x.Payload) && IsWithinPublicationWindow(x.Payload, DateTimeOffset.UtcNow))
        .OrderByDescending(x => ReadDateTimeOffset(x.Payload, "publishedAt") ?? x.CreatedAt)
        .Select(ToRecord).ToArray();
    return Results.Ok(new { data, meta = new { total = data.Length } });
});

app.MapGet("/api/v1/content/navigation", async (AppDbContext db) =>
{
    var records = await db.Records.AsNoTracking().Where(x => x.Resource == "content/navigation" && !x.Archived).ToListAsync();
    var data = records.Where(x => IsPublished(x.Payload))
        .OrderBy(x => ReadInteger(x.Payload, "position") ?? int.MaxValue).ThenBy(x => x.CreatedAt)
        .Select(ToRecord).ToArray();
    return Results.Ok(new { data });
});

app.MapGet("/api/v1/content/store-settings", async (AppDbContext db) =>
{
    var item = await db.Records.AsNoTracking().FirstOrDefaultAsync(x => x.Resource == "settings/store" && !x.Archived);
    if (item is null) return Results.Ok(new { data = new { storeName = "WEBORA", tagline = "", supportEmail = "", whatsapp = "", currency = "SAR", locale = "ar" } });
    return Results.Ok(new { data = new
    {
        storeName = ReadString(item.Payload, "storeName") ?? "WEBORA",
        tagline = ReadString(item.Payload, "tagline") ?? "",
        supportEmail = ReadString(item.Payload, "supportEmail") ?? "",
        whatsapp = ReadString(item.Payload, "whatsapp") ?? "",
        currency = ReadString(item.Payload, "currency") ?? "SAR",
        locale = ReadString(item.Payload, "locale") ?? "ar"
    } });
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


// Migrate the existing visible services, hosting plans, and navigation into PostgreSQL once.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var marker = await db.Records.AsNoTracking().FirstOrDefaultAsync(x => x.Resource == "content/storefront-baseline" && !x.Archived);
    if (marker is null)
    {
        if (!await db.Records.AnyAsync(x => x.Resource == "services" && !x.Archived))
        {
            var services = new[]
            {
                new { name="تصميم وتطوير المواقع", nameEn="Website design & development", slug="web", description="مواقع تعريفية وتجارية سريعة ومتجاوبة بهوية تناسب نشاطك.", descriptionEn="Responsive business and commercial websites tailored to your brand.", startingPrice=500, priceLabel="يبدأ من 500 ر.س", priceLabelEn="From SAR 500", position=1, status="active" },
                new { name="تطوير المتاجر الإلكترونية", nameEn="E-commerce development", slug="ecommerce", description="متجر متكامل بتجربة شراء واضحة وإدارة سهلة للمنتجات والطلبات.", descriptionEn="A complete store with a clear buying journey and easy product management.", startingPrice=1000, priceLabel="يبدأ من 1,000 ر.س", priceLabelEn="From SAR 1,000", position=2, status="active" },
                new { name="الأنظمة ولوحات التحكم", nameEn="Business systems & dashboards", slug="systems", description="أنظمة مخصصة وسير عمل ولوحات متابعة حسب احتياج مشروعك.", descriptionEn="Custom systems, workflows, and dashboards built around your operations.", startingPrice=1500, priceLabel="يبدأ من 1,500 ر.س", priceLabelEn="From SAR 1,500", position=3, status="active" },
                new { name="تطبيقات الجوال", nameEn="Mobile applications", slug="mobile", description="تطبيقات Android وiOS وتجارب مترابطة مع خدماتك الرقمية.", descriptionEn="Android and iOS apps connected to your digital services.", startingPrice=2000, priceLabel="يبدأ من 2,000 ر.س", priceLabelEn="From SAR 2,000", position=4, status="active" },
                new { name="الأتمتة والذكاء الاصطناعي", nameEn="AI & business automation", slug="automation", description="أتمتة إجراءات العمل وربط الأدوات وبناء مساعدين ذكيين.", descriptionEn="Automate workflows, connect tools, and build practical AI assistants.", startingPrice=1000, priceLabel="يبدأ من 1,000 ر.س", priceLabelEn="From SAR 1,000", position=5, status="active" },
                new { name="مساعد واتساب الذكي", nameEn="WhatsApp AI assistant", slug="whatsapp", description="مساعد محادثة للردود الأولية واستقبال الطلبات وتنظيم الاستفسارات.", descriptionEn="A conversational assistant for first-line replies, requests, and inquiries.", startingPrice=1000, priceLabel="يبدأ من 1,000 ر.س", priceLabelEn="From SAR 1,000", position=6, status="active" }
            };
            foreach (var item in services) db.Records.Add(new ResourceRecord { Resource = "services", Payload = JsonSerializer.Serialize(item) });
        }

        if (!await db.Records.AnyAsync(x => x.Resource == "hosting/plans" && !x.Archived))
        {
            var plans = new[]
            {
                new { name="البداية", nameEn="Starter", slug="starter", monthlyPrice=29, annualPrice=290, features="موقع واحد\nشهادة SSL\nنسخ احتياطي أساسي", featuresEn="1 website\nSSL certificate\nBasic backups", featured=false, position=1, status="active" },
                new { name="الأعمال", nameEn="Business", slug="business", monthlyPrice=59, annualPrice=590, features="حتى 5 مواقع\nشهادة SSL\nنسخ احتياطي يومي\nدعم أسرع", featuresEn="Up to 5 websites\nSSL certificate\nDaily backups\nPriority support", featured=true, position=2, status="active" },
                new { name="الاحترافية", nameEn="Professional", slug="pro", monthlyPrice=119, annualPrice=1190, features="حتى 15 موقعاً\nموارد أعلى\nنسخ احتياطي يومي\nدعم مميز", featuresEn="Up to 15 websites\nMore resources\nDaily backups\nPriority support", featured=false, position=3, status="active" }
            };
            foreach (var item in plans) db.Records.Add(new ResourceRecord { Resource = "hosting/plans", Payload = JsonSerializer.Serialize(item) });
        }

        if (!await db.Records.AnyAsync(x => x.Resource == "content/navigation" && !x.Archived))
        {
            var links = new[]
            {
                new { label="القوالب", labelEn="Templates", href="/templates", group="header", position=1, status="active" },
                new { label="الخدمات", labelEn="Services", href="/services", group="header", position=2, status="active" },
                new { label="الاستضافة", labelEn="Hosting", href="/hosting", group="header", position=3, status="active" },
                new { label="من نحن", labelEn="About", href="/about", group="footer", position=1, status="active" },
                new { label="اتصل بنا", labelEn="Contact", href="/contact", group="footer", position=2, status="active" },
                new { label="الأسئلة الشائعة", labelEn="FAQ", href="/faq", group="footer", position=3, status="active" },
                new { label="المدونة", labelEn="Blog", href="/blog", group="footer", position=4, status="active" },
                new { label="الخصوصية", labelEn="Privacy", href="/privacy", group="footer", position=5, status="active" },
                new { label="الشروط", labelEn="Terms", href="/terms", group="footer", position=6, status="active" },
                new { label="التراخيص", labelEn="Licences", href="/licenses", group="footer", position=7, status="active" },
                new { label="الاسترداد", labelEn="Refunds", href="/refunds", group="footer", position=8, status="active" }
            };
            foreach (var item in links) db.Records.Add(new ResourceRecord { Resource = "content/navigation", Payload = JsonSerializer.Serialize(item) });
        }

        var existingPages = await db.Records.AsNoTracking().Where(x => x.Resource == "content/pages" && !x.Archived).ToListAsync();
        if (!existingPages.Any(x => string.Equals(ReadString(x.Payload, "slug"), "about", StringComparison.OrdinalIgnoreCase)))
            db.Records.Add(new ResourceRecord { Resource = "content/pages", Payload = JsonSerializer.Serialize(new { title="من نحن", titleEn="About WEBORA", slug="about", content="تجمع ويبورا بين القوالب الرقمية الجاهزة وخدمات التطوير المخصصة والاستضافة في مكان واحد. نركز على وضوح التجربة وسهولة الاستخدام وبناء حلول قابلة للتوسع وفق احتياج المشروع.\n\nتصميم عملي: واجهات مرتبة ومتجاوبة تساعد الزائر على الوصول إلى ما يحتاجه.\n\nتطوير مرن: حلول مخصصة قابلة للتطوير والتكامل مع الأنظمة المناسبة.\n\nدعم مستمر: مساحة للتواصل والمتابعة وتطوير الخدمات مع نمو المشروع.", contentEn="WEBORA brings ready-made digital templates, custom development, and hosting together. We focus on clear experiences, usability, and solutions that can grow with each project.\n\nPractical design: organized, responsive interfaces that help visitors find what they need.\n\nFlexible development: custom solutions designed to evolve and integrate with the right systems.\n\nOngoing support: a channel for communication, follow-up, and service improvements as projects grow.", status="published" }) });

        var legalPages = new[]
        {
            new { title="سياسة الخصوصية", titleEn="Privacy policy", slug="privacy",
                content="المعلومات التي قد نجمعها\nقد نطلب بيانات التواصل مثل الاسم والبريد الإلكتروني ورقم الجوال عند إنشاء الحساب أو طلب خدمة أو إتمام شراء.\nقد تُعالج بيانات الطلبات والفواتير وسجل التواصل لتقديم الخدمات وإدارة الحسابات والدعم.\nقد تجمع سجلات تقنية أساسية مثل نوع المتصفح وعنوان IP ووقت الطلب لأغراض الأمان وتشخيص الأعطال.\n\nكيف نستخدم المعلومات\nلتنفيذ الطلبات وتقديم المنتجات والخدمات والرد على الاستفسارات.\nلإدارة الحسابات وإتاحة التنزيلات والفواتير والاشتراكات المرتبطة بالعميل.\nلتحسين أداء الموقع وحمايته والوفاء بالالتزامات النظامية عند انطباقها.\n\nمشاركة البيانات وحمايتها\nلا تُباع البيانات الشخصية. وقد تتم مشاركتها بالقدر اللازم مع مزودي الاستضافة والدفع والبريد والخدمات التقنية الذين يساعدون في تشغيل الخدمة، أو عندما يفرض النظام ذلك.\nنستخدم تدابير تقنية وتنظيمية مناسبة لحماية المعلومات، ولا توجد وسيلة نقل أو تخزين إلكتروني يمكن ضمان أمنها المطلق.\n\nحقوقك ومدة الاحتفاظ\nيمكنك طلب الوصول إلى بياناتك أو تصحيحها أو حذفها أو الاعتراض على بعض أوجه معالجتها، وفق الأنظمة المطبقة والاستثناءات النظامية.\nنحتفظ بالمعلومات للمدة اللازمة لتحقيق الأغراض الموضحة أو للوفاء بالالتزامات المحاسبية والنظامية وتسوية النزاعات.\n\nملفات تعريف الارتباط والتحديثات\nقد تُستخدم ملفات ضرورية لتشغيل الموقع وحفظ تفضيلاتك وتحسين التجربة. ويمكن التحكم في ملفات المتصفح من إعداداته.\nقد نحدّث هذه السياسة عند تغير الخدمات أو المتطلبات. سيظهر تاريخ آخر تحديث في هذه الصفحة عند اعتماد النسخة المنشورة.",
                contentEn="Information we may collect\nContact details such as your name, email address, and phone number when you create an account, request a service, or place an order.\nOrder, invoice, and support records needed to provide services and manage customer accounts.\nBasic technical logs, such as browser type, IP address, and request time, for security and troubleshooting.\n\nHow information is used\nTo fulfil orders, provide products and services, and respond to inquiries.\nTo manage accounts and provide customer downloads, invoices, and subscriptions.\nTo improve site performance, protect the service, and meet applicable legal obligations.\n\nSharing and security\nPersonal information is not sold. It may be shared only as needed with hosting, payment, email, and technical service providers, or where required by law.\nAppropriate technical and organizational safeguards are used. No electronic transmission or storage method can be guaranteed to be completely secure.\n\nYour rights and retention\nYou may request access, correction, or deletion of your information, or object to certain processing, subject to applicable law and its exceptions.\nInformation is retained for as long as needed for the stated purposes or to meet accounting, legal, and dispute-resolution requirements.\n\nCookies and updates\nEssential cookies may be used to operate the site, remember preferences, and improve the experience. Browser settings can control cookies.\nThis policy may be updated as services or requirements change. The publication date should be added when the approved version is released.", status="published" },
            new { title="الشروط والأحكام", titleEn="Terms & conditions", slug="terms",
                content="نطاق الخدمة\nتوفر ويبورا قوالب رقمية وخدمات تصميم وتطوير مواقع وتطبيقات وأنظمة، إضافة إلى باقات استضافة وخدمات رقمية أخرى بحسب وصف كل عرض.\nتوضح صفحة المنتج أو عرض السعر نطاق التسليم والمخرجات والمدة والتكلفة وأي متطلبات خاصة. ولا تُعد المحادثات أو المواد التسويقية بديلاً عن اتفاق مكتوب عند الحاجة.\n\nالطلبات والأسعار والدفع\nتُعرض الأسعار بالريال السعودي ما لم يُذكر خلاف ذلك، وقد تتغير قبل تأكيد الطلب. ويُعتمد السعر النهائي الموضح في ملخص الطلب أو عرض السعر المقبول.\nلا يُعد الطلب مدفوعاً إلا بعد تأكيد مزود الدفع أو استلام المبلغ بالطريقة المعتمدة. وتصدر مستندات الطلب وفق البيانات التي يقدمها العميل.\n\nالتزامات العميل\nيلتزم العميل بتقديم معلومات صحيحة، وامتلاك الحقوق اللازمة للمواد والشعارات والمحتوى الذي يرسله، ومراجعة متطلبات المشروع واعتماد المخرجات ضمن المراحل المتفق عليها.\nلا يجوز استخدام الخدمات أو المنتجات في نشاط مخالف للأنظمة أو ينتهك حقوق الآخرين.\n\nالملكية الفكرية والترخيص\nتبقى حقوق الأدوات والمكونات والمواد السابقة التي تملكها ويبورا أو أطرافها محفوظة لأصحابها.\nيحدد وصف المنتج أو الاتفاق المكتوب نطاق الترخيص الممنوح للعميل، بما في ذلك الاستخدام والتعديل وإعادة التوزيع إن سُمح بذلك صراحة.\n\nالمسؤولية والتعديلات\nتُبذل عناية مهنية معقولة في تنفيذ الخدمات، ولا يُضمن توفر الموقع دون انقطاع أو خلوه من جميع الأخطاء أو توافقه مع كل بيئة خارج نطاق الاتفاق.\nتُعالج طلبات التعديل والدعم وفق النطاق والمدة الموضحين في وصف المنتج أو الاتفاق. وأي عمل إضافي قد يتطلب عرض سعر منفصلاً.\n\nالتواصل وتسوية النزاعات\nللاستفسارات المتعلقة بهذه الشروط يمكن التواصل عبر قناة واتساب الموضحة في الموقع.\nتخضع العلاقة للأنظمة ذات الصلة المعمول بها، مع مراعاة حقوق المستهلك والالتزامات النظامية التي لا يجوز الاتفاق على استبعادها.",
                contentEn="Scope of services\nWEBORA offers digital templates, website and application design and development, business systems, hosting plans, and other digital services as described in each offer.\nThe product page or accepted quotation defines deliverables, scope, timeline, price, and any special requirements. Marketing material or informal messages do not replace a written agreement where one is required.\n\nOrders, prices, and payment\nPrices are shown in Saudi riyals unless stated otherwise and may change before an order is confirmed. The final amount is the one shown in the accepted quote or order summary.\nAn order is considered paid only after confirmation by the payment provider or receipt through an approved method. Order documents are issued using the details supplied by the customer.\n\nCustomer responsibilities\nCustomers must provide accurate information, hold the necessary rights to submitted materials and content, and review and approve project deliverables at the agreed stages.\nServices and products may not be used for unlawful purposes or to infringe another party’s rights.\n\nIntellectual property and licence\nRights to pre-existing tools, components, and materials owned by WEBORA or third parties remain with their respective owners.\nThe product description or written agreement defines the licence granted to the customer, including use, modification, and redistribution where expressly permitted.\n\nLiability and revisions\nServices are delivered with reasonable professional care. Continuous availability, zero defects, or compatibility with environments outside the agreed scope are not guaranteed.\nRevisions and support follow the scope and period stated in the product description or agreement. Additional work may require a separate quotation.\n\nContact and disputes\nQuestions about these terms can be sent through the WhatsApp contact channel shown on the website.\nThe relationship is governed by applicable laws and regulations, without limiting mandatory consumer rights or obligations that cannot be excluded by agreement.", status="published" },
            new { title="التراخيص وحقوق الاستخدام", titleEn="Licences & usage rights", slug="licenses",
                content="ترخيص المنتجات الرقمية\nيمنح شراء القالب حق استخدامه وفق نوع الترخيص المحدد في صفحة المنتج أو الفاتورة.\nما لم ينص الترخيص صراحة على خلاف ذلك، لا يجوز إعادة بيع ملفات القالب أو نشرها أو توزيعها كمنتج مستقل أو منح طرف آخر حق الوصول إليها.\nلا تنتقل حقوق العلامات التجارية أو الصور أو الخطوط أو المكتبات التابعة لأطراف ثالثة إلا وفق تراخيص أصحابها.\n\nالتخصيص والاستخدام التجاري\nيجوز تخصيص القالب للمشروع الذي تم شراؤه من أجله ضمن حدود الترخيص.\nقد تتطلب المشاريع المتعددة أو إعادة الاستخدام لعملاء مختلفين ترخيصاً إضافياً بحسب وصف المنتج.\n\nالخدمات المخصصة\nتحدد اتفاقية المشروع ملكية الشيفرة والمخرجات المخصصة وحقوق الاستخدام والتسليم، مع استثناء الأدوات والمكونات السابقة ومكتبات الأطراف الثالثة.\nيجب على العميل الالتزام بتراخيص البرمجيات والخطوط والوسائط الخارجية المستخدمة في مشروعه.",
                contentEn="Digital product licence\nPurchasing a template grants the right to use it under the licence stated on the product page or invoice.\nUnless the licence expressly states otherwise, template files may not be resold, republished, distributed as a standalone product, or shared with another party.\nThird-party trademarks, images, fonts, and libraries remain subject to their respective owners’ licences.\n\nCustomization and commercial use\nA template may be customized for the project for which it was purchased, within the licence scope.\nMultiple projects or reuse for different clients may require an additional licence as described on the product page.\n\nCustom services\nThe project agreement defines ownership of custom code and deliverables and the applicable usage and handover rights, excluding pre-existing tools, components, and third-party libraries.\nCustomers must comply with licences for external software, fonts, and media used in their projects.", status="published" },
            new { title="سياسة الاسترداد", titleEn="Refund policy", slug="refunds",
                content="تقديم طلب الاسترداد\nيمكن للعميل التواصل مع ويبورا عبر واتساب مع رقم الطلب وسبب الطلب وأي مستندات تدعم الحالة.\nتتم مراجعة كل حالة وفق نوع المنتج أو الخدمة وحالة التنفيذ وشروط العرض والأنظمة المطبقة.\n\nالمنتجات الرقمية\nقد تكون المنتجات الرقمية التي تم تسليم ملفاتها أو إتاحة تنزيلها غير قابلة للاسترداد بعد التسليم، إلا إذا كان المنتج معيباً أو لم يطابق وصفه أو أوجب النظام خلاف ذلك.\nإذا تعذر الوصول إلى الملفات بسبب خلل من جانب الخدمة، يتم التحقق من المشكلة ومعالجتها أو تقديم حل مناسب وفق الحالة.\n\nالخدمات المخصصة\nتُراجع طلبات الاسترداد للخدمات المخصصة وفق مراحل العمل المنجزة والتكاليف التي تم الالتزام بها والمخرجات التي تم تسليمها.\nلا يعني إيقاف المشروع تلقائياً استرداد كامل المبلغ؛ ويُحدد أي مبلغ مستحق بعد مراجعة الاتفاق ونطاق العمل المنفذ.\n\nالاستضافة والاشتراكات\nتخضع طلبات استرداد رسوم الاستضافة والاشتراكات لفترة الخدمة المستخدمة وشروط الباقة وسياسة مزود البنية التحتية عند انطباقها.\nتُوضح أي شروط خاصة أو استثناءات في صفحة الباقة أو الاتفاق قبل الشراء.\n\nالمبالغ ووسيلة الإرجاع\nعند الموافقة على الاسترداد، يُعاد المبلغ عبر وسيلة الدفع الأصلية متى كان ذلك متاحاً، أو عبر وسيلة بديلة يتم الاتفاق عليها.\nتعتمد مدة ظهور المبلغ على مزود الدفع والبنك. ولا يُعلن عن مدة ثابتة قبل اعتمادها مع مزود الدفع.",
                contentEn="Requesting a refund\nContact WEBORA through WhatsApp with your order number, reason for the request, and any supporting documents.\nEach request is reviewed according to the product or service type, delivery status, offer terms, and applicable law.\n\nDigital products\nDigital products whose files have been delivered or made available for download may be non-refundable after delivery, except where the product is defective, materially differs from its description, or applicable law requires otherwise.\nIf access to files is prevented by a service-side issue, the issue will be investigated and an appropriate remedy considered.\n\nCustom services\nRefund requests for custom services are assessed against completed milestones, committed costs, and deliverables already supplied.\nProject cancellation does not automatically create an entitlement to a full refund; any amount due is determined after reviewing the agreement and completed work.\n\nHosting and subscriptions\nRefund requests for hosting and subscription fees are assessed against the service period used, plan terms, and infrastructure provider policy where applicable.\nAny special conditions or exclusions should be stated on the plan page or in the agreement before purchase.\n\nRefund method and timing\nApproved refunds are returned to the original payment method where available, or to another method agreed with the customer.\nThe time for funds to appear depends on the payment provider and bank. No fixed processing period is promised until confirmed with the provider.", status="published" }
        };
        foreach (var legalPage in legalPages)
        {
            if (!existingPages.Any(x => string.Equals(ReadString(x.Payload, "slug"), legalPage.slug, StringComparison.OrdinalIgnoreCase)))
            {
                db.Records.Add(new ResourceRecord { Resource = "content/pages", Payload = JsonSerializer.Serialize(legalPage) });
            }
        }

        if (!existingPages.Any(x => string.Equals(ReadString(x.Payload, "slug"), "faq", StringComparison.OrdinalIgnoreCase)))
            db.Records.Add(new ResourceRecord { Resource = "content/pages", Payload = JsonSerializer.Serialize(new { title="الأسئلة الشائعة", titleEn="Frequently asked questions", slug="faq", content="كيف أشتري قالباً؟\nاختر القالب، راجع تفاصيله، أضفه إلى السلة، ثم أكمل بيانات الطلب وانتقل إلى صفحة الدفع.\n\nهل يمكن تخصيص القوالب؟\nنعم، يمكن تخصيص القالب ضمن نطاق الترخيص ووصف المنتج. ويمكنك طلب تعديلات إضافية عبر خدمات التطوير.\n\nما الذي يحدث بعد الدفع؟\nيتم تأكيد حالة الطلب بعد استلام إشعار موثوق من مزود الدفع، ثم تُتاح تفاصيل الطلب والملفات أو خطوات التنفيذ وفق نوع المنتج.\n\nكيف أطلب خدمة مخصصة؟\nانتقل إلى صفحة الخدمات، اختر نوع الخدمة، واملأ نموذج طلب عرض السعر مع تفاصيل المشروع.\n\nهل توجد باقات استضافة؟\nتتوفر باقات استضافة بمستويات مختلفة. راجع صفحة الاستضافة لمعرفة المزايا والأسعار الحالية.\n\nكيف أتواصل مع الدعم؟\nيمكنك التواصل عبر واتساب أو من خلال قسم الدعم في حساب العميل.\n\nهل يمكن استرداد قيمة الطلب؟\nتختلف الشروط حسب نوع المنتج أو الخدمة وحالة التسليم. راجع سياسة الاسترداد قبل الشراء.", contentEn="How do I purchase a template?\nChoose a template, review its details, add it to your cart, complete your order details, and continue to checkout.\n\nCan templates be customized?\nYes. Templates can be customized within the product description and licence. Additional changes can be requested through our development services.\n\nWhat happens after payment?\nThe order is confirmed after a verified payment-provider notification. Order details, files, or next steps are then made available according to the product type.\n\nHow do I request a custom service?\nVisit Services, choose a service, and submit the quote form with your project details.\n\nDo you offer hosting plans?\nHosting plans are offered at different levels. See the Hosting page for current features and prices.\n\nHow can I contact support?\nContact us through WhatsApp or the Support section in your customer account.\n\nCan I request a refund?\nConditions depend on the product or service type and delivery status. Review the Refund Policy before purchasing.", status="published" }) });

        if (!await db.Records.AnyAsync(x => x.Resource == "content/articles" && !x.Archived))
        {
            var articles = new[]
            {
                new { title="كيف تختار الموقع المناسب لنشاطك التجاري؟", titleEn="How to choose the right website for your business", slug="choose-the-right-business-website", excerpt="ابدأ بتحديد هدف الموقع والجمهور والوظائف الأساسية، ثم اختر بنية واضحة وتجربة استخدام تناسب عملاءك.", excerptEn="Start with your website goal, audience, and essential features, then choose a clear structure and user experience for your customers.", content="ابدأ بتحديد هدف الموقع والجمهور والوظائف الأساسية، ثم اختر بنية واضحة وتجربة استخدام تناسب عملاءك.", contentEn="Start with your website goal, audience, and essential features, then choose a clear structure and user experience for your customers.", status="published", position=1 },
                new { title="القالب الجاهز أم التطوير المخصص؟", titleEn="Ready-made template or custom development?", slug="template-or-custom-development", excerpt="القالب نقطة انطلاق سريعة عندما تكون احتياجاتك واضحة، أما التطوير المخصص فيناسب المتطلبات الفريدة والتكاملات وسير العمل الخاص.", excerptEn="A template is a fast starting point when your needs are clear. Custom development is better for unique requirements, integrations, and specialized workflows.", content="القالب نقطة انطلاق سريعة عندما تكون احتياجاتك واضحة، أما التطوير المخصص فيناسب المتطلبات الفريدة والتكاملات وسير العمل الخاص.", contentEn="A template is a fast starting point when your needs are clear. Custom development is better for unique requirements, integrations, and specialized workflows.", status="published", position=2 },
                new { title="أساسيات تجهيز موقعك للإطلاق", titleEn="Preparing your website for launch", slug="website-launch-checklist", excerpt="راجع سرعة الصفحات، توافق الهاتف، شهادة HTTPS، النسخ الاحتياطية، ونماذج التواصل قبل إطلاق موقعك للجمهور.", excerptEn="Review page speed, mobile usability, HTTPS, backups, and contact forms before launching your website.", content="راجع سرعة الصفحات، توافق الهاتف، شهادة HTTPS، النسخ الاحتياطية، ونماذج التواصل قبل إطلاق موقعك للجمهور.", contentEn="Review page speed, mobile usability, HTTPS, backups, and contact forms before launching your website.", status="published", position=3 }
            };
            foreach (var article in articles) db.Records.Add(new ResourceRecord { Resource = "content/articles", Payload = JsonSerializer.Serialize(article) });
        }

        db.Records.Add(new ResourceRecord { Resource = "content/storefront-baseline", Payload = JsonSerializer.Serialize(new { initialized = true, initializedAt = DateTimeOffset.UtcNow }) });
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

// Customer order portal. Every query is scoped to the authenticated customer identity.
var customerApi = app.MapGroup("/api/v1/customer").RequireAuthorization();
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

var resources = new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
{
    ["orders"] = ["orders.read"], ["products"] = ["catalog.read"], ["categories"] = ["catalog.read"],
    ["services"] = ["catalog.read"], ["service-requests"] = ["sales.read"], ["customers"] = ["customers.read"],
    ["subscriptions"] = ["sales.read"], ["invoices"] = ["sales.read"], ["support-tickets"] = ["support.read"],
    ["content/pages"] = ["content.read"], ["content/articles"] = ["content.read"], ["promotions"] = ["catalog.read"],
    ["hosting/plans"] = ["catalog.read"], ["payments"] = ["sales.read"], ["domains"] = ["sales.read"],
    ["content/banners"] = ["content.read"], ["content/navigation"] = ["content.read"], ["reports"] = ["reports.read"], ["notifications"] = ["support.read"]
};
var writable = new HashSet<string>(["products", "categories", "services", "content/pages", "content/articles", "promotions", "hosting/plans", "content/banners", "content/navigation"], StringComparer.OrdinalIgnoreCase);

foreach (var resource in resources.Keys)
{
    var route = resource;
    admin.MapGet("/" + route, async (HttpRequest request, AppDbContext db) =>
    {
        var page = Math.Clamp(int.TryParse(request.Query["page"], out var p) ? p : 1, 1, 100000);
        var size = Math.Clamp(int.TryParse(request.Query["pageSize"], out var s) ? s : 20, 1, 100);
        var search = request.Query["search"].ToString();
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
            record.Payload = payload.GetRawText(); record.UpdatedAt = DateTimeOffset.UtcNow;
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
    var storeName = ReadString(payload.GetRawText(), "storeName");
    var currency = ReadString(payload.GetRawText(), "currency") ?? "SAR";
    var locale = ReadString(payload.GetRawText(), "locale") ?? "ar";
    if (string.IsNullOrWhiteSpace(storeName) || storeName.Length > 100)
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "اسم المتجر مطلوب وبحد أقصى 100 حرف."));
    if (!string.Equals(currency, "SAR", StringComparison.OrdinalIgnoreCase))
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "العملة المدعومة حالياً هي SAR."));
    if (locale is not ("ar" or "en"))
        return Results.BadRequest(new ApiError("VALIDATION_ERROR", "اللغة الافتراضية يجب أن تكون ar أو en."));
    var item = await db.Records.FirstOrDefaultAsync(x => x.Resource == "settings/store" && !x.Archived);
    if (item is null) { item = new ResourceRecord { Resource = "settings/store" }; db.Records.Add(item); }
    item.Payload = payload.GetRawText(); item.UpdatedAt = DateTimeOffset.UtcNow;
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


static decimal? ReadDecimal(string payload, string property)
{
    try { using var document = JsonDocument.Parse(payload); return document.RootElement.TryGetProperty(property, out var value) && value.TryGetDecimal(out var number) ? number : null; }
    catch (JsonException) { return null; }
}

static string[] ReadStringList(string payload, string property)
{
    var value = ReadString(payload, property);
    return string.IsNullOrWhiteSpace(value) ? [] : value.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}

static bool PayloadBoolean(string payload, string property)
{
    try { using var document = JsonDocument.Parse(payload); return document.RootElement.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.True; }
    catch (JsonException) { return false; }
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

    if (resource == "content/navigation")
    {
        var label = ReadString(payload.GetRawText(), "label");
        var href = ReadString(payload.GetRawText(), "href");
        if (string.IsNullOrWhiteSpace(label) || label.Length > 80) return "اسم رابط التنقل مطلوب وبحد أقصى 80 حرفاً.";
        if (string.IsNullOrWhiteSpace(href) || href.Length > 300 || !href.StartsWith("/", StringComparison.Ordinal))
            return "وجهة رابط التنقل يجب أن تكون مساراً داخلياً أو رابط HTTPS.";
        return null;
    }

    if (resource is not ("products" or "categories" or "services" or "hosting/plans" or "content/pages" or "content/articles")) return null;
    var titleKey = resource is "content/pages" or "content/articles" ? "title" : "name";
    var name = ReadString(payload.GetRawText(), titleKey);
    var slug = ReadString(payload.GetRawText(), "slug")?.ToLowerInvariant();
    if (string.IsNullOrWhiteSpace(name) || name.Length > 180) return "اسم السجل أو عنوانه مطلوب وبحد أقصى 180 حرفاً.";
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
    if (resource == "services" && payload.TryGetProperty("startingPrice", out var servicePrice)
        && servicePrice.ValueKind != JsonValueKind.Null && (!servicePrice.TryGetDecimal(out var serviceAmount) || serviceAmount < 0))
        return "السعر الابتدائي للخدمة يجب أن يكون صفراً أو قيمة موجبة.";
    if (resource == "hosting/plans")
    {
        foreach (var priceKey in new[] { "monthlyPrice", "annualPrice" })
            if (!payload.TryGetProperty(priceKey, out var planPrice) || !planPrice.TryGetDecimal(out var planAmount) || planAmount <= 0)
                return "السعر الشهري والسنوي للباقة يجب أن يكونا أكبر من صفر.";
    }
    if (resource is "content/pages" or "content/articles")
    {
        var content = ReadString(payload.GetRawText(), "content");
        if (string.IsNullOrWhiteSpace(content) || content.Length > 50000) return "محتوى الصفحة مطلوب وبحد أقصى 50000 حرف.";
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
