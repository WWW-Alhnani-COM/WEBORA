using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Webora.Api.Migrations;

// Existing deployments already have the Identity and Records tables created by EnsureCreated.
// This no-op baseline lets EF track subsequent migrations without attempting to recreate them.
[DbContext(typeof(AppDbContext))]
[Migration("20261202100000_ExistingSchemaBaseline")]
public sealed class ExistingSchemaBaseline : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) { }
    protected override void Down(MigrationBuilder migrationBuilder) { }
}
