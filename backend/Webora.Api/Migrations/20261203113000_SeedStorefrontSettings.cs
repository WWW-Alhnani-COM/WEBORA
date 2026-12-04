using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Webora.Api.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261203113000_SeedStorefrontSettings")]
public sealed class SeedStorefrontSettings : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            INSERT INTO "Records" ("Id", "Resource", "Payload", "Archived", "CreatedAt", "UpdatedAt")
            SELECT gen_random_uuid(), 'settings/store',
              '{"storeName":"WEBORA","tagline":"حلول رقمية تصنع حضورك القادم","taglineEn":"Digital solutions for what comes next","announcement":"حلول رقمية تصنع حضورك القادم","announcementEn":"Digital solutions for what comes next","footerDescription":"حلول رقمية تُصمم لتناسب طموحك.","footerDescriptionEn":"Digital solutions designed around your ambition.","whatsapp":"966503104101","supportEmail":"","currency":"SAR","locale":"ar"}'::jsonb,
              FALSE, NOW(), NOW()
            WHERE NOT EXISTS (
              SELECT 1 FROM "Records" existing
              WHERE existing."Resource" = 'settings/store' AND COALESCE(existing."Archived", FALSE) = FALSE
            );
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Preserve administrator-edited store settings.
    }
}
