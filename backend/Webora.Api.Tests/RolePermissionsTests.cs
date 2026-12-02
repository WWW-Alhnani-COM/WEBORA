using System.Security.Claims;
using Webora.Api;
using Xunit;

namespace Webora.Api.Tests;

public sealed class SoleAdministratorTests
{
    private const string AdminEmail = "webora@admin.com";

    [Fact]
    public void ConfiguredAdmin_WithSuperAdminRole_IsTheOnlyAdministrator()
    {
        var principal = Principal(AdminEmail, "super_admin");
        Assert.True(RolePermissions.IsSoleAdmin(principal, AdminEmail));
    }

    [Fact]
    public void DifferentEmail_IsDeniedEvenWhenItHasSuperAdminRole()
    {
        var principal = Principal("someone@example.com", "super_admin");
        Assert.False(RolePermissions.IsSoleAdmin(principal, AdminEmail));
    }

    [Theory]
    [InlineData("catalog_manager")]
    [InlineData("sales_manager")]
    [InlineData("support_agent")]
    [InlineData("content_editor")]
    [InlineData("customer")]
    public void LegacyAndCustomerRoles_CannotAccessAdministration(string role)
    {
        var principal = Principal(AdminEmail, role);
        Assert.False(RolePermissions.IsSoleAdmin(principal, AdminEmail));
        Assert.False(RolePermissions.IsAdminRole(role));
        Assert.Empty(RolePermissions.For(role));
    }

    [Fact]
    public void MissingConfiguredAdminEmail_DeniesAllAdministration()
    {
        Assert.False(RolePermissions.IsSoleAdmin(Principal(AdminEmail, "super_admin"), null));
        Assert.False(RolePermissions.IsSoleAdmin(Principal(AdminEmail, "super_admin"), ""));
    }

    [Fact]
    public void OnlySuperAdminRoleIsRecognized()
    {
        Assert.True(RolePermissions.IsAdminRole("super_admin"));
        Assert.True(RolePermissions.IsAdminRole("SUPER_ADMIN"));
        Assert.False(RolePermissions.IsAdminRole("catalog_manager"));
        Assert.False(RolePermissions.IsAdminRole("sales_manager"));
        Assert.False(RolePermissions.IsAdminRole("support_agent"));
        Assert.False(RolePermissions.IsAdminRole("content_editor"));
    }

    [Fact]
    public void SoleAdministratorHasWildcardPermission()
    {
        Assert.Equal(new[] { "*" }, RolePermissions.For("super_admin"));
        Assert.True(RolePermissions.HasPermission(Principal(AdminEmail, "super_admin"), "catalog.write"));
        Assert.False(RolePermissions.HasPermission(Principal(AdminEmail, "customer"), "catalog.write"));
    }

    [Fact]
    public void PrincipalWithoutRole_IsDenied()
    {
        var principal = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(ClaimTypes.Email, AdminEmail)],
            authenticationType: "AutomatedTests"));
        Assert.False(RolePermissions.IsSoleAdmin(principal, AdminEmail));
    }

    private static ClaimsPrincipal Principal(string email, string role) =>
        new(new ClaimsIdentity(
            [new Claim(ClaimTypes.Email, email), new Claim(ClaimTypes.Role, role)],
            authenticationType: "AutomatedTests"));
}
