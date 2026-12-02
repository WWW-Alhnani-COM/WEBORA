using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Webora.Api.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261202110000_PublishCatalogAndSeedFiftyTemplates")]
public sealed class PublishCatalogAndSeedFiftyTemplates : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            UPDATE "Records"
            SET "Payload" = jsonb_set("Payload", '{status}', '"active"'::jsonb, true),
                "UpdatedAt" = NOW()
            WHERE "Resource" = 'categories'
              AND COALESCE("Archived", FALSE) = FALSE
              AND "Payload"->>'slug' IN (
                'ready-made-templates',
                'website-design-development',
                'ecommerce-stores',
                'systems-platforms',
                'hosting-domains'
              );

            INSERT INTO "Records" ("Id", "Resource", "Payload", "Archived", "CreatedAt", "UpdatedAt")
            SELECT gen_random_uuid(), 'products',
                   jsonb_build_object(
                       'name', product.name_ar,
                       'slug', product.slug,
                       'description', product.description,
                       'imageUrl', NULL,
                       'price', product.price,
                       'stockQuantity', 9999,
                       'categoryId', category."Id"::text,
                       'status', 'active',
                       'featured', product.featured
                   ),
                   FALSE, NOW(), NOW()
            FROM (VALUES
                ('ready-made-templates', 'modern-agency-landing', 'قالب موقع شركة عصري', 'واجهة رئيسية أنيقة للشركات مع أقسام الخدمات والأعمال والتواصل، بتصميم متجاوب قابل للتخصيص.', 199, TRUE),
                ('ready-made-templates', 'creative-portfolio', 'قالب معرض أعمال إبداعي', 'قالب لعرض المشاريع والمهارات والخبرات مع صفحات أعمال منظمة وتجربة عرض مناسبة للجوال.', 149, FALSE),
                ('ready-made-templates', 'saas-dashboard-ui', 'قالب لوحة منصة SaaS', 'واجهة لوحة تحكم لمنصات البرمجيات تتضمن مؤشرات ورسومًا بيانية وجداول وإعدادات.', 299, TRUE),
                ('ready-made-templates', 'personal-brand-portfolio', 'قالب الملف الشخصي الاحترافي', 'موقع شخصي للتعريف بصاحب العمل وعرض الخبرات والخدمات ووسائل التواصل.', 129, FALSE),
                ('ready-made-templates', 'real-estate-listing', 'قالب عرض العقارات', 'واجهة عقارية لعرض الوحدات مع البحث والتصفية وبطاقات العقارات وصفحات التفاصيل.', 279, FALSE),
                ('ready-made-templates', 'restaurant-menu', 'قالب المطعم والقائمة الرقمية', 'موقع مطعم مع قائمة أصناف وأقسام وصور ومعلومات الفروع ووسائل التواصل.', 179, FALSE),
                ('ready-made-templates', 'online-course-platform', 'قالب منصة الدورات التعليمية', 'واجهة تعليمية لعرض الدورات والمدربين والمناهج وصفحات التسجيل والمتابعة.', 329, TRUE),
                ('ready-made-templates', 'travel-booking', 'قالب السياحة وحجز الرحلات', 'موقع سياحي لعرض الوجهات والبرامج والباقات وصفحات تفاصيل الرحلات.', 229, FALSE),
                ('ready-made-templates', 'clinic-website', 'قالب العيادة الطبية', 'موقع تعريفي للعيادات يتضمن التخصصات والأطباء ومعلومات الحجز والتواصل.', 189, FALSE),
                ('ready-made-templates', 'construction-company', 'قالب شركة المقاولات', 'واجهة شركة مقاولات لعرض المشاريع والخدمات وفريق العمل وبيانات التواصل.', 219, FALSE),
                ('website-design-development', 'corporate-profile-template', 'قالب الملف التعريفي للشركات', 'هيكل موقع مؤسسي متعدد الصفحات للتعريف بالشركة ورؤيتها وخدماتها وإنجازاتها.', 249, TRUE),
                ('website-design-development', 'startup-landing-template', 'قالب صفحة إطلاق مشروع', 'صفحة هبوط للمشاريع الناشئة تعرض الفكرة والمزايا وخطة العمل ونموذج التواصل.', 149, FALSE),
                ('website-design-development', 'professional-services-template', 'قالب شركات الخدمات المهنية', 'موقع لخدمات الاستشارات والخدمات المهنية مع صفحات التخصصات والفريق وطلب الخدمة.', 199, FALSE),
                ('website-design-development', 'law-firm-template', 'قالب المكتب القانوني', 'واجهة مكتب محاماة لعرض مجالات الممارسة والمحامين والخدمات وطرق التواصل.', 219, FALSE),
                ('website-design-development', 'medical-center-template', 'قالب المركز الطبي', 'موقع مركز طبي متعدد التخصصات مع صفحات الأقسام والأطباء ومواعيد العمل.', 229, FALSE),
                ('website-design-development', 'engineering-company-template', 'قالب الشركة الهندسية', 'موقع هندسي لعرض التخصصات والمشاريع ودراسات الحالة والخدمات الفنية.', 219, FALSE),
                ('website-design-development', 'consulting-template', 'قالب شركة استشارات', 'صفحات تعريفية للاستشارات الإدارية مع عرض الحلول والخبرات وطلب استشارة.', 189, FALSE),
                ('website-design-development', 'nonprofit-template', 'قالب المؤسسة غير الربحية', 'موقع للتعريف بالمبادرات والبرامج والأثر المجتمعي ووسائل الدعم والتواصل.', 169, FALSE),
                ('website-design-development', 'event-landing-template', 'قالب صفحة فعالية ومؤتمر', 'صفحة فعالية تعرض البرنامج والمتحدثين والموقع والتسجيل ومعلومات الحضور.', 159, FALSE),
                ('website-design-development', 'multilingual-business-template', 'قالب موقع أعمال متعدد اللغات', 'هيكل موقع أعمال يدعم عرض المحتوى العربي والإنجليزي مع صفحات وخدمات منظمة.', 279, TRUE),
                ('ecommerce-stores', 'fashion-store-template', 'قالب متجر الأزياء', 'متجر أزياء بصفحات مجموعات ومنتجات وفلاتر المقاسات والألوان وسلة تسوق.', 299, TRUE),
                ('ecommerce-stores', 'electronics-store-template', 'قالب متجر الإلكترونيات', 'واجهة بيع للأجهزة والإلكترونيات مع مواصفات المنتجات والتصنيفات والمقارنة.', 319, FALSE),
                ('ecommerce-stores', 'beauty-store-template', 'قالب متجر الجمال والعناية', 'متجر للعناية والجمال مع تصنيفات المنتجات والعروض وصفحات التفاصيل.', 249, FALSE),
                ('ecommerce-stores', 'furniture-store-template', 'قالب متجر الأثاث والديكور', 'واجهة متجر أثاث تعرض المنتجات والمجموعات وتفاصيل الخامات والأبعاد.', 289, FALSE),
                ('ecommerce-stores', 'grocery-store-template', 'قالب متجر المواد الغذائية', 'متجر للمواد الغذائية مع تصنيفات واضحة وبطاقات المنتجات وتجربة شراء سريعة.', 279, FALSE),
                ('ecommerce-stores', 'jewelry-store-template', 'قالب متجر المجوهرات', 'تصميم متجر راقٍ للمجوهرات مع عرض بصري للمنتجات وتفاصيل القطع.', 269, FALSE),
                ('ecommerce-stores', 'digital-products-store-template', 'قالب متجر المنتجات الرقمية', 'متجر لبيع الملفات والقوالب والمنتجات الرقمية مع صفحات وصف ومزايا المنتج.', 259, TRUE),
                ('ecommerce-stores', 'wholesale-store-template', 'قالب متجر الجملة والتوريد', 'واجهة تجارة جملة لعرض المنتجات والكميات وطلب عروض الأسعار من العملاء.', 329, FALSE),
                ('ecommerce-stores', 'single-product-store-template', 'قالب متجر المنتج الواحد', 'صفحة بيع مركزة لمنتج واحد مع المزايا والمواصفات والأسئلة الشائعة والدعوة للشراء.', 179, FALSE),
                ('ecommerce-stores', 'subscription-store-template', 'قالب متجر الاشتراكات', 'واجهة متجر لعرض الخطط والاشتراكات والمقارنة بين الباقات ومزايا كل خطة.', 299, FALSE),
                ('systems-platforms', 'erp-dashboard-template', 'قالب لوحة نظام ERP', 'واجهة لوحة مؤشرات لنظام موارد مؤسسية مع وحدات ومؤشرات وتقارير تشغيلية.', 349, TRUE),
                ('systems-platforms', 'crm-dashboard-template', 'قالب لوحة CRM', 'واجهة لإدارة العملاء والفرص ومراحل المبيعات والأنشطة والمتابعات.', 299, FALSE),
                ('systems-platforms', 'hr-management-template', 'قالب نظام الموارد البشرية', 'لوحة لإدارة الموظفين والإجازات والحضور والطلبات وملخصات الموارد البشرية.', 299, FALSE),
                ('systems-platforms', 'inventory-system-template', 'قالب إدارة المخزون', 'واجهة لإدارة الأصناف والمستودعات وحركات المخزون والتنبيهات والكميات.', 279, FALSE),
                ('systems-platforms', 'accounting-dashboard-template', 'قالب لوحة المحاسبة', 'واجهة مالية للمصروفات والإيرادات والفواتير والحسابات والتقارير.', 329, TRUE),
                ('systems-platforms', 'project-management-template', 'قالب إدارة المشاريع والمهام', 'لوحة لمتابعة المشاريع والمهام والمواعيد والمسؤوليات ونسب الإنجاز.', 249, FALSE),
                ('systems-platforms', 'school-management-template', 'قالب نظام إدارة المدارس', 'واجهة لإدارة الطلاب والمعلمين والفصول والجداول والنتائج والإعلانات.', 319, FALSE),
                ('systems-platforms', 'booking-platform-template', 'قالب منصة الحجوزات', 'واجهة لإدارة الخدمات والمواعيد والحجوزات والعملاء وحالات الطلب.', 279, FALSE),
                ('systems-platforms', 'ticketing-system-template', 'قالب نظام التذاكر والدعم', 'لوحة لتصنيف التذاكر وتعيين المسؤولين ومتابعة الأولويات وحالات المعالجة.', 239, FALSE),
                ('systems-platforms', 'analytics-dashboard-template', 'قالب لوحة التحليلات', 'واجهة مؤشرات وتقارير تفاعلية لعرض الأداء والاتجاهات ومقارنة النتائج.', 259, FALSE),
                ('hosting-domains', 'hosting-landing-template', 'قالب صفحة شركة استضافة', 'موقع شركة استضافة يعرض الخدمات والباقات والمزايا ومعلومات الدعم.', 199, TRUE),
                ('hosting-domains', 'domain-search-template', 'قالب البحث عن النطاقات', 'واجهة للبحث عن أسماء النطاقات وعرض الامتدادات وخيارات التسجيل والتجديد.', 179, FALSE),
                ('hosting-domains', 'hosting-client-portal-template', 'قالب بوابة عملاء الاستضافة', 'واجهة حساب عميل لمتابعة الخدمات والفواتير وطلبات الدعم وتجديد الاشتراكات.', 299, FALSE),
                ('hosting-domains', 'server-status-dashboard', 'قالب لوحة حالة الخوادم', 'لوحة لعرض حالة الخوادم والخدمات والتنبيهات وسجل التوافر.', 229, FALSE),
                ('hosting-domains', 'ssl-management-template', 'قالب إدارة شهادات SSL', 'واجهة لمتابعة شهادات الأمان وتواريخ الانتهاء وحالة التفعيل والتجديد.', 199, FALSE),
                ('hosting-domains', 'backup-control-panel-template', 'قالب لوحة النسخ الاحتياطي', 'واجهة لإدارة النسخ الاحتياطية والجداول الزمنية وسجل عمليات الاستعادة.', 219, FALSE),
                ('hosting-domains', 'reseller-hosting-template', 'قالب استضافة الموزعين', 'موقع لعرض باقات إعادة البيع ومزاياها ومستويات الموارد وطلبات الاشتراك.', 249, FALSE),
                ('hosting-domains', 'cloud-hosting-template', 'قالب خدمات الاستضافة السحابية', 'واجهة لعرض خدمات السحابة والموارد والباقات ومقارنة المواصفات.', 269, FALSE),
                ('hosting-domains', 'email-hosting-template', 'قالب استضافة البريد الاحترافي', 'موقع لعرض حلول البريد المؤسسي والباقات والميزات وإدارة الحسابات.', 189, FALSE),
                ('hosting-domains', 'maintenance-plans-template', 'قالب باقات صيانة المواقع', 'صفحة لعرض باقات صيانة المواقع والتحديثات والمراقبة والنسخ الاحتياطي.', 159, FALSE)
            ) AS product(category_slug, slug, name_ar, description, price, featured)
            INNER JOIN "Records" category
                ON category."Resource" = 'categories'
               AND COALESCE(category."Archived", FALSE) = FALSE
               AND category."Payload"->>'slug' = product.category_slug
            WHERE NOT EXISTS (
                SELECT 1
                FROM "Records" existing
                WHERE existing."Resource" = 'products'
                  AND COALESCE(existing."Archived", FALSE) = FALSE
                  AND lower(existing."Payload"->>'slug') = product.slug
            );
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Retain published catalog records on rollback to protect administrator edits and sales references.
    }
}
