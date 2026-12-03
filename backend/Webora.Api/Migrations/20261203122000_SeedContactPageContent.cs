using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Webora.Api.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261203122000_SeedContactPageContent")]
public sealed class SeedContactPageContent : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            INSERT INTO "Records" ("Id", "Resource", "Payload", "Archived", "CreatedAt", "UpdatedAt")
            SELECT gen_random_uuid(), 'content/pages',
              '{"slug":"contact","title":"اتصل بنا","titleEn":"Contact us","description":"يسعدنا استقبال استفساراتك ومناقشة مشروعك والإجابة عن أسئلتك.","descriptionEn":"Contact us with questions, project ideas, or requests for assistance.","content":"{\"channelsHeading\":\"قنوات التواصل\",\"channelsHeadingEn\":\"Contact channels\",\"channelsDescription\":\"للاستفسارات العامة وطلبات المشاريع والدعم، تواصل مع فريق ويبورا.\",\"channelsDescriptionEn\":\"For general inquiries, project requests, and support, contact the WEBORA team.\",\"servicesLabel\":\"الخدمات\",\"servicesLabelEn\":\"Services\",\"servicesLink\":\"طلب عرض سعر\",\"servicesLinkEn\":\"Request a quote\",\"hostingLabel\":\"الاستضافة\",\"hostingLabelEn\":\"Hosting\",\"hostingLink\":\"عرض الباقات\",\"hostingLinkEn\":\"View plans\",\"formHeading\":\"أرسل لنا رسالة\",\"formHeadingEn\":\"Send us a message\",\"successTitle\":\"تم استلام رسالتك\",\"successTitleEn\":\"Your message has been received\",\"successDescription\":\"شكراً لتواصلك مع ويبورا.\",\"successDescriptionEn\":\"Thank you for contacting WEBORA.\"}","status":"published","position":6}'::jsonb,
              FALSE, NOW(), NOW()
            WHERE NOT EXISTS (
              SELECT 1 FROM "Records" existing
              WHERE existing."Resource" = 'content/pages'
                AND COALESCE(existing."Archived", FALSE) = FALSE
                AND lower(existing."Payload"->>'slug') = 'contact'
            );
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Preserve CMS edits.
    }
}
