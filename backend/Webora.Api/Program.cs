using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Webora.Api;

var builder = WebApplication.CreateBuilder(args);
var connection = builder.Configuration.GetConnectionString("Default")
    ?? builder.Configuration["DATABASE_URL"];
if (string.IsNullOrWhiteSpace(connection))
    throw new InvalidOperationException("DATABASE_URL or ConnectionStrings__Default must be configured.");
if (connection.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) ||
    connection.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
{
    var uri = new Uri(connection);
    var userInfo = uri.UserInfo.Split(':', 2);
    connection = $"Host={uri.Host};Port={uri.Port};Database={uri.AbsolutePath.TrimStart('/')};Username={Uri.UnescapeDataString(userInfo[0])};Password={Uri.UnescapeDataString(userInfo.ElementAtOrDefault(1) ?? "")};SSL Mode=Require;Trust Server Certificate=true";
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
})
.AddEntityFrameworkStores<AppDbContext>()
.AddDefaultTokenProviders();

builder.Services.ConfigureApplicationCookie(o =>
{
    o.Cookie.Name = "__Host-WEBORA.Admin";
    o.Cookie.HttpOnly = true;
    o.Cookie.SecurePolicy = CookieSecurePolicy.Always;
    o.Cookie.SameSite = SameSiteMode.Strict;
    o.Cookie.Path = "/";
    o.SlidingExpiration = true;
    o.ExpireTimeSpan = TimeSpan.FromHours(8);
    o.LoginPath = "/api/v1/admin/auth/login";
    o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
    o.Events.OnRedirectToAccessDenied = c => { c.Response.StatusCode = 403; return Task.CompletedTask; };
});

var origins = (builder.Configuration["CORS_ORIGINS"] ?? "")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
builder.Services.AddCors(o => o.AddPolicy("storefront", p =>
{
    if (origins.Length > 0) p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials();
}));
builder.Services.AddAuthorization();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddHealthChecks();

var app = builder.Build();
app.Use(async (context, next) =>
{
    if (HttpMethods.IsPost(context.Request.Method) || HttpMethods.IsPut(context.Request.Method) ||
        HttpMethods.IsPatch(context.Request.Method) || HttpMethods.IsDelete(context.Request.Method))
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
app.MapGet("/", () => Results.Ok(new { service = "WEBORA API", version = "v1", status = "ready" }));

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.EnsureCreatedAsync();
    var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
    foreach (var role in new[] { "super_admin", "catalog_manager", "sales_manager", "support_agent", "content_editor" })
        if (!await roles.RoleExistsAsync(role)) await roles.CreateAsync(new IdentityRole(role));

    var email = builder.Configuration["BOOTSTRAP_ADMIN_EMAIL"];
    var password = builder.Configuration["BOOTSTRAP_ADMIN_PASSWORD"];
    if (!string.IsNullOrWhiteSpace(email) && !string.IsNullOrWhiteSpace(password))
    {
        var users = scope.ServiceProvider.GetRequiredService<UserManager<IdentityUser>>();
        var user = await users.FindByEmailAsync(email);
        if (user is null)
        {
            user = new IdentityUser { UserName = email, Email = email, EmailConfirmed = true };
            var created = await users.CreateAsync(user, password);
            if (created.Succeeded) await users.AddToRoleAsync(user, "super_admin");
            else app.Logger.LogError("Bootstrap administrator creation failed: {Errors}", string.Join("; ", created.Errors.Select(e => e.Code)));
        }
    }
}

var admin = app.MapGroup("/api/v1/admin").RequireAuthorization();
app.MapPost("/api/v1/admin/auth/login", async (LoginRequest input, SignInManager<IdentityUser> signIn, UserManager<IdentityUser> users) =>
{
    var user = await users.FindByEmailAsync(input.Email);
    if (user is null) return Results.Json(new ApiError("INVALID_CREDENTIALS", "بيانات الدخول غير صحيحة."), statusCode: 401);
    var result = await signIn.PasswordSignInAsync(user, input.Password, isPersistent: false, lockoutOnFailure: true);
    if (!result.Succeeded) return Results.Json(new ApiError("INVALID_CREDENTIALS", "بيانات الدخول غير صحيحة أو الحساب مقفل مؤقتاً."), statusCode: 401);
    return Results.Ok(new { data = await AdminDto.Create(user, users) });
}).AllowAnonymous();

app.MapGet("/api/v1/admin/auth/me", async (ClaimsPrincipal principal, UserManager<IdentityUser> users) =>
{
    var user = await users.GetUserAsync(principal);
    return user is null ? Results.Unauthorized() : Results.Ok(new { data = await AdminDto.Create(user, users) });
}).RequireAuthorization();
app.MapPost("/api/v1/admin/auth/logout", async (SignInManager<IdentityUser> signIn) =>
{
    await signIn.SignOutAsync();
    return Results.NoContent();
}).RequireAuthorization();

var resources = new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
{
    ["orders"] = ["orders.read"], ["products"] = ["catalog.read"], ["categories"] = ["catalog.read"],
    ["services"] = ["catalog.read"], ["service-requests"] = ["sales.read"], ["customers"] = ["customers.read"],
    ["subscriptions"] = ["sales.read"], ["invoices"] = ["sales.read"], ["support-tickets"] = ["support.read"],
    ["content/pages"] = ["content.read"], ["content/articles"] = ["content.read"], ["promotions"] = ["catalog.read"],
    ["hosting/plans"] = ["catalog.read"], ["payments"] = ["sales.read"], ["domains"] = ["sales.read"],
    ["content/banners"] = ["content.read"], ["content/navigation"] = ["content.read"], ["roles"] = ["security.read"],
    ["reports"] = ["reports.read"], ["audit-logs"] = ["audit.read"]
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
        var query = db.Records.AsNoTracking().Where(x => x.Resource == route);
        var all = await query.OrderByDescending(x => x.CreatedAt).ToListAsync();
        if (!string.IsNullOrWhiteSpace(search))
            all = all.Where(x => x.Payload.Contains(search, StringComparison.OrdinalIgnoreCase)).ToList();
        return Results.Ok(new { data = all.Skip((page - 1) * size).Take(size).Select(x => ToRecord(x)).ToArray(), meta = new { page, pageSize = size, total = all.Count } });
    }).RequireAuthorization();

    if (writable.Contains(route))
    {
        admin.MapPost("/" + route, async (JsonElement payload, ClaimsPrincipal actor, AppDbContext db) =>
        {
            if (payload.ValueKind != JsonValueKind.Object) return Results.BadRequest(new ApiError("VALIDATION_ERROR", "يجب إرسال كائن JSON."));
            var record = new ResourceRecord { Resource = route, Payload = payload.GetRawText(), CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow };
            db.Records.Add(record);
            db.AuditLogs.Add(Audit(actor, "create", route, record.Id.ToString()));
            await db.SaveChangesAsync();
            return Results.Created($"/api/v1/admin/{route}/{record.Id}", new { data = ToRecord(record) });
        }).RequireAuthorization();

        admin.MapPatch("/" + route + "/{id:guid}", async (Guid id, JsonElement payload, ClaimsPrincipal actor, AppDbContext db) =>
        {
            var record = await db.Records.FirstOrDefaultAsync(x => x.Id == id && x.Resource == route);
            if (record is null) return Results.NotFound(new ApiError("NOT_FOUND", "السجل غير موجود."));
            if (payload.ValueKind != JsonValueKind.Object) return Results.BadRequest(new ApiError("VALIDATION_ERROR", "يجب إرسال كائن JSON."));
            record.Payload = payload.GetRawText(); record.UpdatedAt = DateTimeOffset.UtcNow;
            db.AuditLogs.Add(Audit(actor, "update", route, id.ToString()));
            await db.SaveChangesAsync();
            return Results.Ok(new { data = ToRecord(record) });
        }).RequireAuthorization();

        admin.MapDelete("/" + route + "/{id:guid}", async (Guid id, ClaimsPrincipal actor, AppDbContext db) =>
        {
            var record = await db.Records.FirstOrDefaultAsync(x => x.Id == id && x.Resource == route);
            if (record is null) return Results.NotFound(new ApiError("NOT_FOUND", "السجل غير موجود."));
            record.Archived = true; record.UpdatedAt = DateTimeOffset.UtcNow;
            db.AuditLogs.Add(Audit(actor, "archive", route, id.ToString()));
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization();
    }
}

admin.MapGet("/overview", async (AppDbContext db) =>
{
    var counts = await db.Records.Where(x => !x.Archived).GroupBy(x => x.Resource)
        .Select(g => new { resource = g.Key, total = g.Count() }).ToListAsync();
    return Results.Ok(new { data = counts });
}).RequireAuthorization();

admin.MapGet("/settings/store", async (AppDbContext db) =>
{
    var item = await db.Records.FirstOrDefaultAsync(x => x.Resource == "settings/store" && !x.Archived);
    return Results.Ok(new { data = item is null ? (object)new { } : JsonSerializer.Deserialize<JsonElement>(item.Payload) });
}).RequireAuthorization();
admin.MapPut("/settings/store", async (JsonElement payload, ClaimsPrincipal actor, AppDbContext db) =>
{
    var item = await db.Records.FirstOrDefaultAsync(x => x.Resource == "settings/store" && !x.Archived);
    if (item is null) { item = new ResourceRecord { Resource = "settings/store", CreatedAt = DateTimeOffset.UtcNow }; db.Records.Add(item); }
    item.Payload = payload.GetRawText(); item.UpdatedAt = DateTimeOffset.UtcNow;
    db.AuditLogs.Add(Audit(actor, "update", "settings/store", item.Id.ToString()));
    await db.SaveChangesAsync();
    return Results.Ok(new { data = JsonSerializer.Deserialize<JsonElement>(item.Payload) });
}).RequireAuthorization();

app.Run();

static object ToRecord(ResourceRecord r) => new { id = r.Id, resource = r.Resource, archived = r.Archived, createdAt = r.CreatedAt, updatedAt = r.UpdatedAt, fields = JsonSerializer.Deserialize<JsonElement>(r.Payload) };
static AuditLog Audit(ClaimsPrincipal actor, string action, string resource, string id) => new()
{
    ActorId = actor.FindFirstValue(ClaimTypes.NameIdentifier) ?? "unknown",
    Action = action, Resource = resource, ResourceId = id, CreatedAt = DateTimeOffset.UtcNow
};

record LoginRequest(string Email, string Password);
record ApiError(string Code, string Message);
