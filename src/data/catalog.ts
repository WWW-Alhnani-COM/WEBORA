import type { CartLine, Template } from '../types/storefront'
export type { CartLine, Template } from '../types/storefront'

 { id: string; name: string; category: string; categoryEn: string; description: string; descriptionEn: string; price: number; badge?: string; stack: string }
 { id: string; name: string; price: number; qty: number; kind: 'template' | 'hosting' }

const templates: Template[] = [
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
export const services = [
  { id: 'web', title: 'تصميم وتطوير المواقع', en: 'Website design & development', desc: 'مواقع تعريفية وتجارية سريعة ومتجاوبة بهوية تناسب نشاطك.', enDesc: 'Responsive business and commercial websites tailored to your brand.', price: 'يبدأ من 500 ر.س' },
  { id: 'ecommerce', title: 'تطوير المتاجر الإلكترونية', en: 'E-commerce development', desc: 'متجر متكامل بتجربة شراء واضحة وإدارة سهلة للمنتجات والطلبات.', enDesc: 'A complete store with a clear buying journey and easy product management.', price: 'يبدأ من 1,000 ر.س' },
  { id: 'systems', title: 'الأنظمة ولوحات التحكم', en: 'Business systems & dashboards', desc: 'أنظمة مخصصة وسير عمل ولوحات متابعة حسب احتياج مشروعك.', enDesc: 'Custom systems, workflows, and dashboards built around your operations.', price: 'يبدأ من 1,500 ر.س' },
  { id: 'mobile', title: 'تطبيقات الجوال', en: 'Mobile applications', desc: 'تطبيقات Android وiOS وتجارب مترابطة مع خدماتك الرقمية.', enDesc: 'Android and iOS apps connected to your digital services.', price: 'يبدأ من 2,000 ر.س' },
  { id: 'automation', title: 'الأتمتة والذكاء الاصطناعي', en: 'AI & business automation', desc: 'أتمتة إجراءات العمل وربط الأدوات وبناء مساعدين ذكيين.', enDesc: 'Automate workflows, connect tools, and build practical AI assistants.', price: 'يبدأ من 1,000 ر.س' },
  { id: 'whatsapp', title: 'مساعد واتساب الذكي', en: 'WhatsApp AI assistant', desc: 'مساعد محادثة للردود الأولية واستقبال الطلبات وتنظيم الاستفسارات.', enDesc: 'A conversational assistant for first-line replies, requests, and inquiries.', price: 'يبدأ من 1,000 ر.س' },
]
export const hostingPlans = [
  { id: 'starter', name: 'البداية', en: 'Starter', price: 29, annualPrice: 290, period: 'شهرياً', enPeriod: 'monthly', features: ['موقع واحد', 'شهادة SSL', 'نسخ احتياطي أساسي'], enFeatures: ['1 website', 'SSL certificate', 'Basic backups'] },
  { id: 'business', name: 'الأعمال', en: 'Business', price: 59, annualPrice: 590, period: 'شهرياً', enPeriod: 'monthly', features: ['حتى 5 مواقع', 'شهادة SSL', 'نسخ احتياطي يومي', 'دعم أسرع'], enFeatures: ['Up to 5 websites', 'SSL certificate', 'Daily backups', 'Priority support'], featured: true },
  { id: 'pro', name: 'الاحترافية', en: 'Professional', price: 119, annualPrice: 1190, period: 'شهرياً', enPeriod: 'monthly', features: ['حتى 15 موقعاً', 'موارد أعلى', 'نسخ احتياطي يومي', 'دعم مميز'], enFeatures: ['Up to 15 websites', 'More resources', 'Daily backups', 'Priority support'] },
]