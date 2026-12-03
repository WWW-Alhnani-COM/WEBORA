using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Webora.Api.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261203121000_FixMobileHomeNavigationAndBlogActions")]
public sealed class FixMobileHomeNavigationAndBlogActions : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            INSERT INTO "Records" ("Id", "Resource", "Payload", "Archived", "CreatedAt", "UpdatedAt")
            SELECT gen_random_uuid(), 'content/navigation',
              '{"label":"الرئيسية","labelEn":"Home","target":"home","placement":"mobile","position":1,"status":"active"}'::jsonb,
              FALSE, NOW(), NOW()
            WHERE NOT EXISTS (
              SELECT 1 FROM "Records"
              WHERE "Resource" = 'content/navigation'
                AND COALESCE("Archived", FALSE) = FALSE
                AND "Payload"->>'target' = 'home'
                AND "Payload"->>'placement' = 'mobile'
            );

            UPDATE "Records"
            SET "Payload" = "Payload" || jsonb_build_object('ctaLabel', 'اطلب استشارة لمشروعك', 'ctaLabelEn', 'Discuss your project'),
                "UpdatedAt" = NOW()
            WHERE "Resource" = 'content/articles'
              AND COALESCE("Archived", FALSE) = FALSE
              AND "Payload"->>'slug' = 'choose-the-right-business-website'
              AND "Payload"->>'ctaLabel' IS NULL;

            UPDATE "Records"
            SET "Payload" = "Payload" || jsonb_build_object('ctaLabel', 'استكشف القوالب', 'ctaLabelEn', 'Explore templates'),
                "UpdatedAt" = NOW()
            WHERE "Resource" = 'content/articles'
              AND COALESCE("Archived", FALSE) = FALSE
              AND "Payload"->>'slug' = 'template-or-custom-development'
              AND "Payload"->>'ctaLabel' IS NULL;

            UPDATE "Records"
            SET "Payload" = "Payload" || jsonb_build_object('ctaLabel', 'تعرف على باقات الاستضافة', 'ctaLabelEn', 'View hosting plans'),
                "UpdatedAt" = NOW()
            WHERE "Resource" = 'content/articles'
              AND COALESCE("Archived", FALSE) = FALSE
              AND "Payload"->>'slug' = 'website-launch-checklist'
              AND "Payload"->>'ctaLabel' IS NULL;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Keep the seeded mobile link and article labels to preserve administrator changes.
    }
}
