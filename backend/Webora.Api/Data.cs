using System.Security.Claims;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Webora.Api;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityDbContext<IdentityUser>(options), IDataProtectionKeyContext
{
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();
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
    public static Task<object> Create(IdentityUser user, UserManager<IdentityUser> users) =>
        Task.FromResult<object>(new
        {
            id = user.Id,
            name = user.UserName,
            email = user.Email,
            roles = new[] { "super_admin" },
            permissions = new[] { "*" }
        });
}

public static class CustomerAuthRules
{
    public const string CustomerRole = "customer";
    public const string DisplayNameClaim = "webora:display_name";

    public static bool IsReservedAdminEmail(string? email) =>
        string.Equals(email?.Trim(), RolePermissions.SoleAdminEmail, StringComparison.OrdinalIgnoreCase);

    public static bool CanAuthenticateAsCustomer(string? email, bool hasCustomerRole) =>
        hasCustomerRole && !IsReservedAdminEmail(email);
}

public static class RolePermissions
{
    public const string SoleAdminRole = "super_admin";
    public const string SoleAdminEmail = "webora@admin.com";

    public static bool IsAdminRole(string role) =>
        string.Equals(role, SoleAdminRole, StringComparison.OrdinalIgnoreCase);

    public static string[] For(string role) =>
        IsAdminRole(role) ? ["*"] : [];

    public static bool IsSoleAdmin(ClaimsPrincipal principal) =>
        principal.IsInRole(SoleAdminRole) &&
        string.Equals(principal.FindFirstValue(ClaimTypes.Email), SoleAdminEmail, StringComparison.OrdinalIgnoreCase);

    public static bool HasPermission(ClaimsPrincipal principal, string permission) =>
        principal.IsInRole(SoleAdminRole);
}
