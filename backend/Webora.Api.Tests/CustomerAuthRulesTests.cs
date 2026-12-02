using Webora.Api;
using Xunit;

namespace Webora.Api.Tests;

public sealed class CustomerAuthRulesTests
{
    [Theory]
    [InlineData("webora@admin.com")]
    [InlineData("WEBORA@ADMIN.COM")]
    [InlineData(" webora@admin.com ")]
    public void AdministratorEmail_IsReservedFromCustomerAuthentication(string email)
    {
        Assert.True(CustomerAuthRules.IsReservedAdminEmail(email));
        Assert.False(CustomerAuthRules.CanAuthenticateAsCustomer(email, hasCustomerRole: true));
    }

    [Theory]
    [InlineData("client@example.com")]
    [InlineData("another@example.org")]
    public void CustomerWithCustomerRole_CanAuthenticate(string email)
    {
        Assert.False(CustomerAuthRules.IsReservedAdminEmail(email));
        Assert.True(CustomerAuthRules.CanAuthenticateAsCustomer(email, hasCustomerRole: true));
    }

    [Fact]
    public void AccountWithoutCustomerRole_CannotAuthenticateAsCustomer()
    {
        Assert.False(CustomerAuthRules.CanAuthenticateAsCustomer("client@example.com", hasCustomerRole: false));
    }

    [Fact]
    public void CustomerRoleIsDistinctFromAdministratorRole()
    {
        Assert.Equal("customer", CustomerAuthRules.CustomerRole);
        Assert.NotEqual(RolePermissions.SoleAdminRole, CustomerAuthRules.CustomerRole);
    }
}
