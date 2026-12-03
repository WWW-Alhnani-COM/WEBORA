import type { Template } from '../types/storefront'
export type { CartLine, Template } from '../types/storefront'

export const templates: Template[] = [
  { id: 'storefront', name: 'متجر إلكتروني فاخر', category: 'المتاجر الإلكترونية', categoryEn: 'E-commerce', description: 'واجهة متجر عصرية قابلة للتخصيص مع صفحات المنتجات والتصنيفات.', descriptionEn: 'A modern customizable storefront with product and category pages.', price: 249, badge: 'الأكثر طلباً', stack: 'React · Tailwind' },
  { id: 'agency', name: 'موقع شركة احترافي', category: 'مواقع الشركات', categoryEn: 'Business websites', description: 'موقع تعريفي متكامل للشركات ومقدمي الخدمات.', descriptionEn: 'A complete corporate website for businesses and service providers.', price: 199, stack: 'HTML · CSS · JS' },
  { id: 'dashboard', name: 'لوحة تحكم إدارية', category: 'لوحات التحكم', categoryEn: 'Dashboards', description: 'لوحة تحكم منظمة لإدارة البيانات والمؤشرات والتقارير.', descriptionEn: 'A structured admin dashboard for data, metrics, and reports.', price: 299, badge: 'جديد', stack: 'React · TypeScript' },
  { id: 'portfolio', name: 'معرض أعمال شخصي', category: 'المواقع الشخصية', categoryEn: 'Portfolios', description: 'اعرض أعمالك وخبراتك بطريقة أنيقة وسريعة.', descriptionEn: 'Showcase your work and experience with a clean, fast layout.', price: 149, stack: 'Next.js · Tailwind' },
  { id: 'realestate', name: 'منصة عقارية', category: 'العقارات', categoryEn: 'Real estate', description: 'قالب لعرض العقارات والبحث والتصفية وصفحات التفاصيل.', descriptionEn: 'A property listing template with search, filters, and detail pages.', price: 349, stack: 'Next.js · React' },
  { id: 'restaurant', name: 'موقع مطعم ومقهى', category: 'المطاعم والضيافة', categoryEn: 'Hospitality', description: 'قائمة رقمية وصفحات تعريفية وتجربة مناسبة للجوال.', descriptionEn: 'A digital menu and restaurant website optimized for mobile.', price: 179, stack: 'HTML · CSS · JS' },
  { id: 'education', name: 'منصة تعليم إلكتروني', category: 'التعليم والتدريب', categoryEn: 'Education', description: 'واجهة دورات ودروس ومدربين وصفحات تسجيل للمتعلمين.', descriptionEn: 'A learning platform layout for courses, lessons, instructors, and enrollment.', price: 329, badge: 'جديد', stack: 'Next.js · React' },
  { id: 'travel', name: 'موقع سياحة وسفر', category: 'السياحة والسفر', categoryEn: 'Travel', description: 'قالب لعرض الوجهات والرحلات والباقات السياحية.', descriptionEn: 'A travel website template for destinations, trips, and tour packages.', price: 229, stack: 'React · Tailwind' },
  { id: 'saas', name: 'واجهة منصة SaaS', category: 'منصات البرمجيات', categoryEn: 'SaaS platforms', description: 'صفحات تسويقية ومزايا وأسعار وواجهة تعريفية لمنصتك.', descriptionEn: 'A SaaS marketing layout with product features, pricing, and onboarding pages.', price: 279, stack: 'Next.js · TypeScript' },
]
export const categories = ['الكل', ...Array.from(new Set(templates.map(item => item.category)))]
