using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Webora.Api.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261203100000_SeedDatabaseManagedServicesAndHosting")]
public sealed class SeedDatabaseManagedServicesAndHosting : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            INSERT INTO "Records" ("Id", "Resource", "Payload", "Archived", "CreatedAt", "UpdatedAt")
            SELECT gen_random_uuid(), seed.resource, seed.payload::jsonb, FALSE, NOW(), NOW()
            FROM (VALUES
              ('services', '{"name":"تصميم وتطوير المواقع","nameEn":"Website design & development","slug":"web","description":"مواقع تعريفية وتجارية سريعة ومتجاوبة بهوية تناسب نشاطك.","descriptionEn":"Responsive business and commercial websites tailored to your brand.","startingPrice":500,"priceLabel":"يبدأ من 500 ر.س","priceLabelEn":"Starting at SAR 500","position":1,"status":"active"}'),
              ('services', '{"name":"تطوير المتاجر الإلكترونية","nameEn":"E-commerce development","slug":"ecommerce","description":"متجر متكامل بتجربة شراء واضحة وإدارة سهلة للمنتجات والطلبات.","descriptionEn":"A complete store with a clear buying journey and easy product management.","startingPrice":1000,"priceLabel":"يبدأ من 1,000 ر.س","priceLabelEn":"Starting at SAR 1,000","position":2,"status":"active"}'),
              ('services', '{"name":"الأنظمة ولوحات التحكم","nameEn":"Business systems & dashboards","slug":"systems","description":"أنظمة مخصصة وسير عمل ولوحات متابعة حسب احتياج مشروعك.","descriptionEn":"Custom systems, workflows, and dashboards built around your operations.","startingPrice":1500,"priceLabel":"يبدأ من 1,500 ر.س","priceLabelEn":"Starting at SAR 1,500","position":3,"status":"active"}'),
              ('services', '{"name":"تطبيقات الجوال","nameEn":"Mobile applications","slug":"mobile","description":"تطبيقات Android وiOS وتجارب مترابطة مع خدماتك الرقمية.","descriptionEn":"Android and iOS apps connected to your digital services.","startingPrice":2000,"priceLabel":"يبدأ من 2,000 ر.س","priceLabelEn":"Starting at SAR 2,000","position":4,"status":"active"}'),
              ('services', '{"name":"الأتمتة والذكاء الاصطناعي","nameEn":"AI & business automation","slug":"automation","description":"أتمتة إجراءات العمل وربط الأدوات وبناء مساعدين ذكيين.","descriptionEn":"Automate workflows, connect tools, and build practical AI assistants.","startingPrice":1000,"priceLabel":"يبدأ من 1,000 ر.س","priceLabelEn":"Starting at SAR 1,000","position":5,"status":"active"}'),
              ('services', '{"name":"مساعد واتساب الذكي","nameEn":"WhatsApp AI assistant","slug":"whatsapp","description":"مساعد محادثة للردود الأولية واستقبال الطلبات وتنظيم الاستفسارات.","descriptionEn":"A conversational assistant for first-line replies, requests, and inquiries.","startingPrice":1000,"priceLabel":"يبدأ من 1,000 ر.س","priceLabelEn":"Starting at SAR 1,000","position":6,"status":"active"}'),
              ('hosting/plans', '{"name":"البداية","nameEn":"Starter","slug":"starter","monthlyPrice":29,"annualPrice":290,"period":"شهرياً","enPeriod":"monthly","features":["موقع واحد","شهادة SSL","نسخ احتياطي أساسي"],"enFeatures":["1 website","SSL certificate","Basic backups"],"featured":false,"position":1,"status":"active"}'),
              ('hosting/plans', '{"name":"الأعمال","nameEn":"Business","slug":"business","monthlyPrice":59,"annualPrice":590,"period":"شهرياً","enPeriod":"monthly","features":["حتى 5 مواقع","شهادة SSL","نسخ احتياطي يومي","دعم أسرع"],"enFeatures":["Up to 5 websites","SSL certificate","Daily backups","Priority support"],"featured":true,"position":2,"status":"active"}'),
              ('hosting/plans', '{"name":"الاحترافية","nameEn":"Professional","slug":"pro","monthlyPrice":119,"annualPrice":1190,"period":"شهرياً","enPeriod":"monthly","features":["حتى 15 موقعاً","موارد أعلى","نسخ احتياطي يومي","دعم مميز"],"enFeatures":["Up to 15 websites","More resources","Daily backups","Priority support"],"featured":false,"position":3,"status":"active"}')
            ) AS seed(resource, payload)
            WHERE NOT EXISTS (
              SELECT 1 FROM "Records" existing
              WHERE existing."Resource" = seed.resource
                AND COALESCE(existing."Archived", FALSE) = FALSE
                AND lower(existing."Payload"->>'slug') = lower(seed.payload::jsonb->>'slug')
            );
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Seeded records are retained to protect administrator edits and operational references.
    }
}
