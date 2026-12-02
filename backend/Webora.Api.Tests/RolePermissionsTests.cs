using System.Security.Claims;
using Webora.Api;
using Xunit;

namespace Webora.Api.Tests;

public sealed class RolePermissionsTests
{
    [Theory]
    [InlineData("super_admin", "catalog.read")]
    [InlineData("super_admin", "catalog.write")]
    [InlineData("super_admin", "orders.read")]
    [InlineData("super_admin", "content.write")]
    [InlineData("super_admin", "reports.read")]
    [InlineData("super_admin", "roles.manage")]
    [InlineData("super_admin", "audit.read")]
    [InlineData("super_admin", "settings.write")]
    public void SuperAdmin_HasEveryAdministrativePermission(string role, string permission)
    {
        Assert.True(HasPermission(role, permission));
    }

    [Theory]
    [InlineData("catalog_manager", "catalog.read", true)]
    [InlineData("catalog_manager", "catalog.write", true)]
    [InlineData("catalog_manager", "orders.read", false)]
    [InlineData("sales_manager", "orders.read", true)]
    [InlineData("sales_manager", "sales.read", true)]
    [InlineData("sales_manager", "customers.read", true)]
    [InlineData("sales_manager", "catalog.write", false)]
    [InlineData("support_agent", "support.read", true)]
    [InlineData("support_agent", "support.write", true)]
    [InlineData("support_agent", "customers.read", true)]
    [InlineData("support_agent", "orders.read", false)]
    [InlineData("content_editor", "content.read", true)]
    [InlineData("content_editor", "content.write", true)]
    [InlineData("content_editor", "catalog.write", false)]
    public void SpecialistRoles_ReceiveOnlyTheirMappedPermissions(string role, string permission, bool expected)
    {
        Assert.Equal(expected, HasPermission(role, permission));
    }

    [Fact]
    public void UnknownRole_IsNotAnAdminRole_AndReceivesNoPermissions()
    {
        var principal = Principal("customer");
        Assert.False(RolePermissions.IsAdminRole("customer"));
        Assert.False(RolePermissions.HasPermission(principal, "catalog.read"));
        Assert.Empty(RolePermissions.For("customer"));
    }

    [Fact]
    public void PrincipalWithoutRole_ReceivesNoPermissions()
    {
        var principal = new ClaimsPrincipal(new ClaimsIdentity());
        Assert.False(RolePermissions.HasPermission(principal, "catalog.read"));
    }

    [Fact]
    public void PermissionComparison_IsCaseInsensitive()
    {
        Assert.True(HasPermission("catalog_manager", "CATALOG.READ"));
    }

    private static bool HasPermission(string role, string permission) =>
        RolePermissions.HasPermission(Principal(role), permission);

    private static ClaimsPrincipal Principal(string role) =>
        new(new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, "automated-test-user"), new Claim(ClaimTypes.Role, role)],
            authenticationType: "AutomatedTests"));
}
