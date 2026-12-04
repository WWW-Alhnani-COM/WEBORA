using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Webora.Api.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261203120000_SeedStorefrontMarketingPages")]
public sealed class SeedStorefrontMarketingPages : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            INSERT INTO "Records" ("Id", "Resource", "Payload", "Archived", "CreatedAt", "UpdatedAt")
            SELECT gen_random_uuid(), seed.resource, seed.payload::jsonb, FALSE, NOW(), NOW()
            FROM (VALUES
                ('content/pages','{"slug":"home","title":"الرئيسية","titleEn":"Home","description":"القوالب والخدمات والاستضافة في مكان واحد.","descriptionEn":"Templates, services, and hosting in one place.","position":1,"content":"{\"catalogEyebrow\":\"قوالب مختارة\",\"catalogEyebrowEn\":\"CURATED TEMPLATES\",\"catalogHeading\":\"ابدأ مشروعك من أساس جاهز\",\"catalogHeadingEn\":\"A head start for your next project\",\"catalogLink\":\"عرض جميع القوالب\",\"catalogLinkEn\":\"Browse all templates\",\"servicesEyebrow\":\"خدماتنا\",\"servicesEyebrowEn\":\"OUR SERVICES\",\"servicesHeading\":\"من الفكرة إلى الإطلاق\",\"servicesHeadingEn\":\"From idea to launch\",\"servicesLink\":\"كل الخدمات\",\"servicesLinkEn\":\"All services\",\"categoriesEyebrow\":\"تصفح حسب المجال\",\"categoriesEyebrowEn\":\"BROWSE BY INDUSTRY\",\"categoriesHeading\":\"قوالب لمجالات متنوعة\",\"categoriesHeadingEn\":\"Templates for different industries\",\"categoriesLink\":\"كل التصنيفات\",\"categoriesLinkEn\":\"All categories\",\"hostingEyebrow\":\"استضافة تناسب نموك\",\"hostingEyebrowEn\":\"HOSTING THAT SCALES\",\"hostingHeading\":\"بنية موثوقة لحضورك الرقمي.\",\"hostingHeadingEn\":\"Reliable infrastructure for your online presence.\",\"hostingDescription\":\"اختر باقة استضافة واضحة، وابدأ بتجهيز موقعك.\",\"hostingDescriptionEn\":\"Choose a straightforward hosting plan and get your website ready.\",\"hostingCta\":\"استكشف الباقات\",\"hostingCtaEn\":\"Explore plans\",\"bannerNote\":\"تصميم متقن. تجربة أبسط. نتائج أوضح.\",\"bannerNoteEn\":\"Thoughtful design. Simpler experiences. Clearer results.\"}","status":"published"}'),
                ('content/pages','{"slug":"services","title":"خدمات التطوير الرقمي","titleEn":"Digital development services","description":"حلول تقنية مصممة وفق احتياجات مشروعك، من الفكرة إلى الإطلاق والتطوير.","descriptionEn":"Digital solutions shaped around your business, from idea to launch and beyond.","position":4,"content":"{\"heroEyebrow\":\"حلول حسب الطلب\",\"heroEyebrowEn\":\"MADE FOR YOUR BUSINESS\",\"heroHeading\":\"خدمات التطوير الرقمي\",\"heroHeadingEn\":\"Digital development services\",\"heroDescription\":\"حلول تقنية مصممة وفق احتياجات مشروعك، من الفكرة إلى الإطلاق والتطوير.\",\"heroDescriptionEn\":\"Digital solutions shaped around your business, from idea to launch and beyond.\",\"quoteEyebrow\":\"ابدأ مشروعك\",\"quoteEyebrowEn\":\"START A PROJECT\",\"quoteHeading\":\"اطلب عرض سعر مخصص\",\"quoteHeadingEn\":\"Request a custom quote\",\"quoteDescription\":\"شاركنا تفاصيل مشروعك وسيتواصل معك فريق ويبورا لمناقشة الخطوات التالية.\",\"quoteDescriptionEn\":\"Tell us about your project and the WEBORA team will follow up about next steps.\",\"benefitsAr\":[\"مراجعة احتياج المشروع\",\"تحديد النطاق والمدة\",\"عرض واضح للتكلفة\"],\"benefitsEn\":[\"Project scope review\",\"Scope and timeline\",\"Clear cost estimate\"],\"budgetOptionsAr\":[\"أقل من 1,000\",\"1,000 – 3,000\",\"3,000 – 7,000\",\"أكثر من 7,000\",\"غير محدد\"],\"budgetOptionsEn\":[\"Under 1,000\",\"1,000 – 3,000\",\"3,000 – 7,000\",\"Over 7,000\",\"Not specified\"],\"successTitle\":\"تم استلام طلبك بنجاح.\",\"successTitleEn\":\"Your request has been received.\",\"successDescription\":\"سنراجع التفاصيل ونتواصل معك عبر بيانات التواصل التي أدخلتها.\",\"successDescriptionEn\":\"We will review the details and contact you using the information you provided.\"}","status":"published"}'),
                ('content/pages','{"slug":"hosting","title":"الاستضافة","titleEn":"Hosting","description":"باقات شهرية مبدئية. تفاصيل الموارد والتوفر النهائي تؤكد قبل تفعيل الخدمة.","descriptionEn":"Starter monthly plans. Final resources and availability are confirmed before activation.","position":5,"content":"{\"eyebrow\":\"استضافة ويبورا\",\"eyebrowEn\":\"WEBORA HOSTING\",\"heading\":\"استضافة بسيطة وواضحة\",\"headingEn\":\"Hosting made straightforward\",\"description\":\"باقات شهرية مبدئية. تفاصيل الموارد والتوفر النهائي تؤكد قبل تفعيل الخدمة.\",\"descriptionEn\":\"Starter monthly plans. Final resources and availability are confirmed before activation.\",\"domainHeading\":\"ابحث عن نطاقك\",\"domainHeadingEn\":\"Find your domain\",\"domainDescription\":\"تحقق من صحة اسم النطاق ثم تواصل معنا لفحص التوفر والتسجيل يدوياً.\",\"domainDescriptionEn\":\"Check the domain format, then contact us to verify availability and registration manually.\",\"domainCta\":\"استفسر عبر واتساب\",\"domainCtaEn\":\"Ask on WhatsApp\",\"disclaimer\":\"تنبيه: الباقات المعروضة أسعار استرشادية في نموذج الواجهة. لا يتم إنشاء اشتراك أو تفعيل استضافة تلقائياً في هذه النسخة.\",\"disclaimerEn\":\"Notice: displayed plans are indicative frontend prices. This version does not automatically create or activate hosting subscriptions.\"}","status":"published"}')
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
        // Keep seeded content so administrator edits are not lost.
    }
}
