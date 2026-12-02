using System.Security.Claims;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Webora.Api;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityDbContext<IdentityUser>(options)
{
    public DbSet<ResourceRecord> Records => Set<ResourceRecord>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.Entity<ResourceRecord>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Resource).HasMaxLength(120).IsRequired();
            e.Property(x => x.Payload).HasColumnType("jsonb").IsRequired();
            e.HasIndex(x => new { x.Resource, x.CreatedAt });
        });
        builder.Entity<AuditLog>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Action).HasMaxLength(80);
            e.Property(x => x.Resource).HasMaxLength(120);
            e.HasIndex(x => x.CreatedAt);
        });
    }
}

public sealed class ResourceRecord
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Resource { get; set; } = "";
    public string Payload { get; set; } = "{}";
    public bool Archived { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class AuditLog
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string ActorId { get; set; } = "";
    public string Action { get; set; } = "";
    public string Resource { get; set; } = "";
    public string ResourceId { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public static class AdminDto
{
    public static async Task<object> Create(IdentityUser user, UserManager<IdentityUser> users)
    {
        var roles = await users.GetRolesAsync(user);
        return new { id = user.Id, name = user.UserName, email = user.Email, roles, permissions = roles.SelectMany(RolePermissions.For).Distinct().ToArray() };
    }
}

public static class RolePermissions
{
    private static readonly Dictionary<string, string[]> Map = new(StringComparer.OrdinalIgnoreCase)
    {
        ["super_admin"] = ["*"],
        ["catalog_manager"] = ["catalog.read", "catalog.write"],
        ["sales_manager"] = ["orders.read", "sales.read", "customers.read"],
        ["support_agent"] = ["support.read", "support.write", "customers.read"],
        ["content_editor"] = ["content.read", "content.write"]
    };
    public static bool IsAdminRole(string role) => Map.ContainsKey(role);
    public static string[] For(string role) => Map.TryGetValue(role, out var permissions) ? permissions : [];

    public static bool HasPermission(ClaimsPrincipal principal, string permission) =>
        principal.Claims
            .Where(claim => claim.Type == ClaimTypes.Role || claim.Type == "role")
            .SelectMany(claim => For(claim.Value))
            .Any(granted => granted == "*" || string.Equals(granted, permission, StringComparison.OrdinalIgnoreCase));
}
