using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Webora.Api.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261202100100_SeedApprovedCatalogCategories")]
public sealed class SeedApprovedCatalogCategories : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            INSERT INTO "Records" ("Id", "Resource", "Payload", "Archived", "CreatedAt", "UpdatedAt")
            SELECT gen_random_uuid(), 'categories',
                   jsonb_build_object(
                       'name', category.name_ar,
                       'nameEn', category.name_en,
                       'slug', category.slug,
                       'description', category.description,
                       'status', 'draft'
                   ),
                   FALSE, NOW(), NOW()
            FROM (VALUES
                ('القوالب الجاهزة', 'Ready-made Templates', 'ready-made-templates', 'قوالب مواقع جاهزة قابلة للعرض والشراء بعد إضافة بيانات كل قالب.'),
                ('تصميم وتطوير المواقع', 'Website Design & Development', 'website-design-development', 'خدمات تصميم وتطوير المواقع حسب متطلبات العميل.'),
                ('المتاجر الإلكترونية', 'E-commerce Stores', 'ecommerce-stores', 'إنشاء وتطوير المتاجر الإلكترونية وحلول البيع عبر الإنترنت.'),
                ('الأنظمة والمنصات', 'Systems & Platforms', 'systems-platforms', 'تطوير الأنظمة الإدارية والمنصات الرقمية حسب الطلب.'),
                ('الاستضافة والنطاقات', 'Hosting & Domains', 'hosting-domains', 'خدمات الاستضافة والنطاقات بعد تحديد الخطط والتفاصيل.')
            ) AS category(name_ar, name_en, slug, description)
            WHERE NOT EXISTS (
                SELECT 1 FROM "Records" existing
                WHERE existing."Resource" = 'categories'
                  AND COALESCE(existing."Archived", FALSE) = FALSE
                  AND lower(existing."Payload"->>'slug') = category.slug
            );
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            DELETE FROM "Records"
            WHERE "Resource" = 'categories'
              AND "Payload"->>'slug' IN (
                'ready-made-templates',
                'website-design-development',
                'ecommerce-stores',
                'systems-platforms',
                'hosting-domains'
              );
            """);
    }
}
