import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { api, getApiBaseUrl, resolveApiAssetUrl } from '../lib/api'
import './admin.css'

type Row = Record<string, unknown> & { id?: string | number }
type Section = 'overview'|'orders'|'products'|'categories'|'services'|'quotes'|'contactMessages'|'customers'|'subscriptions'|'invoices'|'support'|'pages'|'articles'|'promotions'|'payments'|'hostingPlans'|'domains'|'banners'|'navigation'|'roles'|'reports'|'notifications'|'audit'|'storeSettings'|'settings'
type Field = {key:string;label:string;type?:'number'|'textarea'|'select'|'file'|'datetime-local';required?:boolean;options?:{value:string;label:string}[]}
type Resource = {title:string;path:string;editable?:boolean;fields?:Field[]}
type Envelope<T> = {data:T;meta?:{total?:number}}
const resources:Partial<Record<Section,Resource>> = {
 orders:{title:'الطلبات',path:'/api/v1/admin/orders',editable:true,fields:[{key:'orderNumber',label:'رقم الطلب'},{key:'customerName',label:'اسم العميل'},{key:'customerEmail',label:'بريد العميل'},{key:'phone',label:'رقم الجوال'},{key:'country',label:'الدولة'},{key:'status',label:'حالة الطلب',type:'select',options:[{value:'pending_payment',label:'بانتظار الدفع'},{value:'confirmed',label:'مؤكد'},{value:'processing',label:'قيد التنفيذ'},{value:'completed',label:'مكتمل'},{value:'cancelled',label:'ملغي'},{value:'refunded',label:'مسترد'}]},{key:'paymentStatus',label:'حالة الدفع',type:'select',options:[{value:'not_started',label:'لم يبدأ'},{value:'pending',label:'قيد الانتظار'},{value:'paid',label:'مدفوع'},{value:'failed',label:'فشل'},{value:'refunded',label:'مسترد'}]},{key:'fulfillmentStatus',label:'حالة التنفيذ',type:'select',options:[{value:'unfulfilled',label:'لم ينفذ'},{value:'processing',label:'قيد التنفيذ'},{value:'fulfilled',label:'تم التنفيذ'},{value:'cancelled',label:'ملغي'}]},{key:'notes',label:'ملاحظات العميل',type:'textarea'},{key:'adminNotes',label:'ملاحظات داخلية',type:'textarea'}]},
 products:{title:'القوالب والمنتجات',path:'/api/v1/admin/products',editable:true,fields:[{key:'name',label:'اسم المنتج',required:true},{key:'slug',label:'الرابط المختصر (إنجليزي)',required:true},{key:'description',label:'الوصف',type:'textarea'},{key:'imageUrl',label:'صورة المنتج',type:'file'},{key:'price',label:'السعر (SAR)',type:'number',required:true},{key:'stockQuantity',label:'الكمية المتاحة',type:'number'},{key:'categoryId',label:'التصنيف',type:'select',required:true},{key:'status',label:'حالة النشر',type:'select',required:true,options:[{value:'draft',label:'مسودة'},{value:'active',label:'منشور'}]},{key:'featured',label:'منتج مميز',type:'select',options:[{value:'false',label:'لا'},{value:'true',label:'نعم'}]}]},
 categories:{title:'التصنيفات',path:'/api/v1/admin/categories',editable:true,fields:[{key:'name',label:'اسم التصنيف',required:true},{key:'nameEn',label:'اسم التصنيف بالإنجليزية'},{key:'slug',label:'الرابط المختصر (إنجليزي)',required:true},{key:'description',label:'الوصف',type:'textarea'},{key:'status',label:'حالة النشر',type:'select',required:true,options:[{value:'draft',label:'مسودة'},{value:'active',label:'منشور'}]}]},
 services:{title:'الخدمات',path:'/api/v1/admin/services',editable:true,fields:[{key:'name',label:'اسم الخدمة بالعربية',required:true},{key:'nameEn',label:'اسم الخدمة بالإنجليزية',required:true},{key:'slug',label:'المعرّف',required:true},{key:'description',label:'الوصف بالعربية',type:'textarea'},{key:'descriptionEn',label:'الوصف بالإنجليزية',type:'textarea'},{key:'startingPrice',label:'السعر الابتدائي (SAR)',type:'number'},{key:'priceLabel',label:'نص السعر بالعربية'},{key:'priceLabelEn',label:'نص السعر بالإنجليزية'},{key:'position',label:'الترتيب',type:'number'},{key:'status',label:'الحالة',type:'select',options:[{value:'active',label:'منشور'},{value:'draft',label:'مسودة'}]}]},
 promotions:{title:'القسائم والعروض',path:'/api/v1/admin/promotions',editable:true,fields:[{key:'code',label:'رمز القسيمة',required:true},{key:'discountType',label:'نوع الخصم (fixed / percentage)'},{key:'discountValue',label:'قيمة الخصم',type:'number',required:true},{key:'startsAt',label:'تاريخ البداية'},{key:'endsAt',label:'تاريخ النهاية'},{key:'status',label:'الحالة'}]},
 payments:{title:'عمليات الدفع',path:'/api/v1/admin/payments'},
 hostingPlans:{title:'باقات الاستضافة',path:'/api/v1/admin/hosting/plans',editable:true,fields:[{key:'name',label:'اسم الباقة بالعربية',required:true},{key:'nameEn',label:'اسم الباقة بالإنجليزية',required:true},{key:'slug',label:'المعرّف',required:true},{key:'monthlyPrice',label:'السعر الشهري (SAR)',type:'number',required:true},{key:'annualPrice',label:'السعر السنوي (SAR)',type:'number',required:true},{key:'period',label:'وصف الدورة بالعربية'},{key:'enPeriod',label:'وصف الدورة بالإنجليزية'},{key:'features',label:'المميزات بالعربية (كل ميزة في سطر)',type:'textarea'},{key:'enFeatures',label:'المميزات بالإنجليزية (كل ميزة في سطر)',type:'textarea'},{key:'featured',label:'باقة مميزة',type:'select',options:[{value:'true',label:'نعم'},{value:'false',label:'لا'}]},{key:'position',label:'الترتيب',type:'number'},{key:'status',label:'الحالة',type:'select',options:[{value:'active',label:'منشور'},{value:'draft',label:'مسودة'}]}]},
 domains:{title:'النطاقات',path:'/api/v1/admin/domains'},
 banners:{title:'بنرات الصفحة الرئيسية',path:'/api/v1/admin/content/banners',editable:true,fields:[
  {key:'placement',label:'موضع البنر',type:'select',required:true,options:[{value:'top',label:'أسفل الهيدر مباشرة'},{value:'hero',label:'منطقة الهيرو الرئيسية'},{value:'inline-after-catalog',label:'بعد القوالب المختارة'},{value:'inline-before-categories',label:'قبل تصنيفات المجالات'},{value:'inline-before-hosting',label:'قبل قسم الاستضافة'}]},
  {key:'desktopAspectRatio',label:'نسبة عرض الكمبيوتر',type:'select',required:true,options:[{value:'16:9',label:'16:9 — غلاف عريض'},{value:'3:1',label:'3:1 — بانر متجر'},{value:'8:1',label:'8:1 — شريط علوي'},{value:'custom',label:'ارتفاع مخصص'}]},
  {key:'mobileAspectRatio',label:'نسبة عرض الجوال',type:'select',required:true,options:[{value:'3:4',label:'3:4 — عمودي'},{value:'9:16',label:'9:16 — شاشة كاملة'},{value:'16:9',label:'16:9 — أفقي'},{value:'custom',label:'ارتفاع مخصص'}]},
  {key:'containerWidth',label:'عرض البنر',type:'select',required:true,options:[{value:'contained',label:'داخل حاوية الموقع مع فراغ حوله'},{value:'full',label:'بعرض الشاشة بالكامل'}]},
  {key:'desktopHeight',label:'ارتفاع الكمبيوتر عند اختيار مخصص (px)',type:'number'},
  {key:'mobileHeight',label:'ارتفاع الجوال عند اختيار مخصص (px)',type:'number'},
  {key:'marginTop',label:'المسافة العلوية (px)',type:'number'},
  {key:'marginBottom',label:'المسافة السفلية (px)',type:'number'},
  {key:'borderRadius',label:'استدارة الحواف (px)',type:'number'},
  {key:'contentAlignment',label:'محاذاة محتوى البنر',type:'select',options:[{value:'start',label:'بداية البنر'},{value:'center',label:'الوسط'},{value:'end',label:'نهاية البنر'}]},
  {key:'imageFit',label:'طريقة ملاءمة الصورة',type:'select',options:[{value:'cover',label:'ملء المساحة'},{value:'contain',label:'إظهار الصورة كاملة'}]},
  {key:'imagePosition',label:'موضع الصورة',type:'select',options:[{value:'center',label:'الوسط'},{value:'top',label:'أعلى'},{value:'bottom',label:'أسفل'},{value:'left',label:'يسار'},{value:'right',label:'يمين'}]},
  {key:'showArrows',label:'إظهار أسهم التنقل',type:'select',options:[{value:'true',label:'نعم'},{value:'false',label:'لا'}]},
  {key:'showDots',label:'إظهار مؤشرات الشرائح',type:'select',options:[{value:'true',label:'نعم'},{value:'false',label:'لا'}]},
  {key:'autoPlay',label:'التمرير التلقائي',type:'select',options:[{value:'true',label:'تفعيل'},{value:'false',label:'إيقاف'}]},
  {key:'autoPlaySeconds',label:'مدة الانتقال بالثواني',type:'number'},
  {key:'title',label:'العنوان الرئيسي (عربي)',required:true},
  {key:'titleEn',label:'العنوان الرئيسي (إنجليزي)',required:true},
  {key:'eyebrow',label:'النص العلوي (عربي)'},
  {key:'eyebrowEn',label:'النص العلوي (إنجليزي)'},
  {key:'accent',label:'النص المميز (عربي)',required:true},
  {key:'accentEn',label:'النص المميز (إنجليزي)',required:true},
  {key:'description',label:'الوصف (عربي)',type:'textarea'},
  {key:'descriptionEn',label:'الوصف (إنجليزي)',type:'textarea'},
  {key:'imageUrl',label:'صورة الكمبيوتر',type:'file'},
  {key:'mobileImageUrl',label:'صورة الجوال (اختيارية)',type:'file'},
  {key:'imageAlt',label:'وصف الصورة (عربي)'},
  {key:'imageAltEn',label:'وصف الصورة (إنجليزي)'},
  {key:'primaryLabel',label:'نص الزر الأساسي (عربي)',required:true},
  {key:'primaryLabelEn',label:'نص الزر الأساسي (إنجليزي)',required:true},
  {key:'primaryTarget',label:'وجهة الزر الأساسي',type:'select',required:true,options:[{value:'templates',label:'القوالب'},{value:'services',label:'الخدمات'},{value:'hosting',label:'الاستضافة'},{value:'contact',label:'اتصل بنا'},{value:'about',label:'من نحن'}]},
  {key:'secondaryLabel',label:'نص الزر الثانوي (عربي)'},
  {key:'secondaryLabelEn',label:'نص الزر الثانوي (إنجليزي)'},
  {key:'secondaryTarget',label:'وجهة الزر الثانوي',type:'select',options:[{value:'templates',label:'القوالب'},{value:'services',label:'الخدمات'},{value:'hosting',label:'الاستضافة'},{value:'contact',label:'اتصل بنا'},{value:'about',label:'من نحن'}]},
  {key:'note',label:'النص السفلي (عربي)'},
  {key:'noteEn',label:'النص السفلي (إنجليزي)'},
  {key:'position',label:'ترتيب الشريحة',type:'number',required:true},
  {key:'startsAt',label:'موعد بدء العرض',type:'datetime-local'},
  {key:'endsAt',label:'موعد انتهاء العرض',type:'datetime-local'},
  {key:'status',label:'حالة البنر',type:'select',required:true,options:[{value:'active',label:'منشور'},{value:'draft',label:'مسودة / متوقف'}]}
]},
 navigation:{title:'قوائم التنقل',path:'/api/v1/admin/content/navigation',editable:true,fields:[{key:'label',label:'اسم الرابط بالعربية',required:true},{key:'labelEn',label:'اسم الرابط بالإنجليزية',required:true},{key:'target',label:'وجهة الرابط',type:'select',required:true,options:['home','templates','services','hosting','about','contact','faq','blog','privacy','terms','licenses','refunds'].map(value=>({value,label:value}))},{key:'placement',label:'مكان الرابط',type:'select',required:true,options:[{value:'main',label:'القائمة الرئيسية'},{value:'mobile',label:'قائمة الجوال'},{value:'footer',label:'تذييل الموقع'}]},{key:'position',label:'الترتيب',type:'number'},{key:'status',label:'الحالة',type:'select',options:[{value:'active',label:'منشور'},{value:'draft',label:'مسودة'}]}]},
 roles:{title:'الأدوار والصلاحيات',path:'/api/v1/admin/roles'},
 reports:{title:'التقارير',path:'/api/v1/admin/reports/summary'},notifications:{title:'الإشعارات',path:'/api/v1/admin/notifications'},
 audit:{title:'سجل العمليات',path:'/api/v1/admin/audit-logs'},
 storeSettings:{title:'هوية المتجر',path:'/api/v1/admin/settings/store',editable:true,fields:[{key:'storeName',label:'اسم المتجر',required:true},{key:'tagline',label:'الوصف التعريفي بالعربية'},{key:'taglineEn',label:'الوصف التعريفي بالإنجليزية'},{key:'announcement',label:'شريط الإعلان بالعربية'},{key:'announcementEn',label:'شريط الإعلان بالإنجليزية'},{key:'footerDescription',label:'وصف التذييل بالعربية'},{key:'footerDescriptionEn',label:'وصف التذييل بالإنجليزية'},{key:'supportEmail',label:'بريد الدعم'},{key:'whatsapp',label:'رقم واتساب (أرقام فقط)'},{key:'currency',label:'العملة',type:'select',options:[{value:'SAR',label:'ريال سعودي (SAR)'}]},{key:'locale',label:'اللغة الافتراضية',type:'select',options:[{value:'ar',label:'العربية'},{value:'en',label:'English'}]}]},
 quotes:{title:'طلبات عروض الأسعار',path:'/api/v1/admin/service-requests',editable:true,fields:[{key:'name',label:'اسم العميل'},{key:'email',label:'البريد الإلكتروني'},{key:'serviceId',label:'معرّف الخدمة'},{key:'serviceName',label:'الخدمة'},{key:'submittedAt',label:'وقت الإرسال'},{key:'budget',label:'الميزانية'},{key:'details',label:'تفاصيل الطلب',type:'textarea'},{key:'status',label:'الحالة',type:'select',options:[{value:'new',label:'جديد'},{value:'under_review',label:'قيد المراجعة'},{value:'quoted',label:'تم إرسال عرض السعر'},{value:'accepted',label:'مقبول'},{value:'rejected',label:'مرفوض'},{value:'closed',label:'مغلق'}]},{key:'adminNotes',label:'ملاحظات داخلية',type:'textarea'}]},
 contactMessages:{title:'رسائل التواصل',path:'/api/v1/admin/contact-messages',editable:true,fields:[{key:'name',label:'الاسم'},{key:'email',label:'البريد الإلكتروني'},{key:'subject',label:'الموضوع'},{key:'message',label:'الرسالة',type:'textarea'},{key:'submittedAt',label:'وقت الإرسال'},{key:'status',label:'الحالة',type:'select',options:[{value:'new',label:'جديد'},{value:'read',label:'تمت القراءة'},{value:'replied',label:'تم الرد'},{value:'closed',label:'مغلق'}]},{key:'adminNotes',label:'ملاحظات داخلية',type:'textarea'}]},
 customers:{title:'العملاء',path:'/api/v1/admin/customers'},
 subscriptions:{title:'الاشتراكات',path:'/api/v1/admin/subscriptions',editable:true,fields:[{key:'customerId',label:'معرّف العميل',required:true},{key:'customerName',label:'اسم العميل'},{key:'customerEmail',label:'بريد العميل'},{key:'planSlug',label:'معرّف الباقة',required:true},{key:'planName',label:'اسم الباقة',required:true},{key:'billingCycle',label:'دورة الفوترة',type:'select',required:true,options:[{value:'monthly',label:'شهري'},{value:'annual',label:'سنوي'}]},{key:'price',label:'قيمة الاشتراك (SAR)',type:'number',required:true},{key:'status',label:'الحالة',type:'select',required:true,options:[{value:'pending_payment',label:'بانتظار الدفع'},{value:'active',label:'نشط'},{value:'suspended',label:'معلق'},{value:'cancelled',label:'ملغي'},{value:'expired',label:'منتهي'}]},{key:'startsAt',label:'تاريخ البداية',type:'datetime-local'},{key:'endsAt',label:'تاريخ الانتهاء',type:'datetime-local'},{key:'nextBillingAt',label:'موعد التجديد التالي',type:'datetime-local'},{key:'domain',label:'النطاق المرتبط'},{key:'notes',label:'ملاحظات',type:'textarea'}]},
 invoices:{title:'الفواتير',path:'/api/v1/admin/invoices',editable:true,fields:[{key:'invoiceNumber',label:'رقم الفاتورة',required:true},{key:'orderId',label:'معرّف الطلب'},{key:'customerId',label:'معرّف العميل',required:true},{key:'customerName',label:'اسم العميل'},{key:'customerEmail',label:'بريد العميل'},{key:'subtotal',label:'المجموع الفرعي (SAR)',type:'number'},{key:'tax',label:'الضريبة (SAR)',type:'number'},{key:'total',label:'الإجمالي (SAR)',type:'number',required:true},{key:'currency',label:'العملة'},{key:'status',label:'الحالة',type:'select',required:true,options:[{value:'draft',label:'مسودة'},{value:'issued',label:'صادرة'},{value:'paid',label:'مدفوعة'},{value:'overdue',label:'متأخرة'},{value:'void',label:'ملغاة'},{value:'refunded',label:'مستردة'}]},{key:'issuedAt',label:'تاريخ الإصدار',type:'datetime-local'},{key:'dueAt',label:'تاريخ الاستحقاق',type:'datetime-local'},{key:'notes',label:'ملاحظات',type:'textarea'}]},
 support:{title:'تذاكر الدعم',path:'/api/v1/admin/support-tickets',editable:true,fields:[{key:'subject',label:'عنوان التذكرة'},{key:'customerName',label:'اسم العميل'},{key:'customerEmail',label:'بريد العميل'},{key:'category',label:'التصنيف'},{key:'messages',label:'المحادثة الحالية (JSON)',type:'textarea'},{key:'reply',label:'إرسال رد للعميل',type:'textarea'},{key:'priority',label:'الأولوية',type:'select',options:[{value:'low',label:'منخفضة'},{value:'normal',label:'عادية'},{value:'high',label:'مرتفعة'},{value:'urgent',label:'عاجلة'}]},{key:'status',label:'الحالة',type:'select',options:[{value:'open',label:'مفتوحة'},{value:'in_progress',label:'قيد المعالجة'},{value:'waiting_customer',label:'بانتظار العميل'},{value:'resolved',label:'تم الحل'},{value:'closed',label:'مغلقة'}]},{key:'adminNotes',label:'ملاحظات داخلية',type:'textarea'}]},
 pages:{title:'صفحات الموقع',path:'/api/v1/admin/content/pages',editable:true,fields:[{key:'title',label:'العنوان بالعربية',required:true},{key:'titleEn',label:'العنوان بالإنجليزية',required:true},{key:'slug',label:'معرّف الصفحة',required:true},{key:'description',label:'الوصف بالعربية',type:'textarea'},{key:'descriptionEn',label:'الوصف بالإنجليزية',type:'textarea'},{key:'content',label:'محتوى الصفحة بصيغة JSON',type:'textarea'},{key:'position',label:'الترتيب',type:'number'},{key:'status',label:'الحالة',type:'select',options:[{value:'published',label:'منشور'},{value:'draft',label:'مسودة'}]}]},
 articles:{title:'المقالات',path:'/api/v1/admin/content/articles',editable:true,fields:[{key:'title',label:'عنوان المقال بالعربية',required:true},{key:'titleEn',label:'عنوان المقال بالإنجليزية',required:true},{key:'slug',label:'معرّف المقال',required:true},{key:'excerpt',label:'المقتطف بالعربية',type:'textarea'},{key:'excerptEn',label:'المقتطف بالإنجليزية',type:'textarea'},{key:'category',label:'التصنيف بالعربية'},{key:'categoryEn',label:'التصنيف بالإنجليزية'},{key:'content',label:'المحتوى بالعربية',type:'textarea'},{key:'contentEn',label:'المحتوى بالإنجليزية',type:'textarea'},{key:'target',label:'وجهة زر المقال'},{key:'position',label:'الترتيب',type:'number'},{key:'status',label:'الحالة',type:'select',options:[{value:'published',label:'منشور'},{value:'draft',label:'مسودة'}]}]},
}
const nav:{key:Section;label:string;icon:string;group:string}[]=[
 {key:'overview',label:'نظرة عامة',icon:'◫',group:'الرئيسية'},{key:'orders',label:'الطلبات',icon:'▤',group:'المبيعات'},
 {key:'products',label:'القوالب والمنتجات',icon:'▦',group:'المتجر'},{key:'categories',label:'التصنيفات',icon:'▧',group:'المتجر'},{key:'services',label:'الخدمات',icon:'◇',group:'المتجر'},
 {key:'hostingPlans',label:'باقات الاستضافة',icon:'▤',group:'المتجر'},{key:'promotions',label:'القسائم والعروض',icon:'%',group:'المبيعات'},{key:'payments',label:'عمليات الدفع',icon:'◈',group:'المالية'},{key:'domains',label:'النطاقات',icon:'◎',group:'المتجر'},
 {key:'quotes',label:'طلبات التسعير',icon:'☷',group:'العملاء'},{key:'contactMessages',label:'رسائل التواصل',icon:'✉',group:'العملاء'},{key:'customers',label:'العملاء',icon:'♙',group:'العملاء'},{key:'subscriptions',label:'الاشتراكات',icon:'↻',group:'العملاء'},
 {key:'invoices',label:'الفواتير',icon:'▣',group:'المالية'},{key:'support',label:'الدعم الفني',icon:'✉',group:'العملاء'},
 {key:'pages',label:'صفحات الموقع',icon:'▤',group:'المحتوى'},{key:'articles',label:'المقالات',icon:'✎',group:'المحتوى'},{key:'banners',label:'البنرات',icon:'▧',group:'المحتوى'},{key:'navigation',label:'قوائم التنقل',icon:'☷',group:'المحتوى'},
 {key:'reports',label:'التقارير',icon:'▥',group:'التحليلات'},{key:'notifications',label:'الإشعارات',icon:'♧',group:'النظام'},{key:'roles',label:'الأدوار والصلاحيات',icon:'♙',group:'النظام'},{key:'audit',label:'سجل العمليات',icon:'◷',group:'النظام'},{key:'storeSettings',label:'هوية المتجر',icon:'◉',group:'النظام'},{key:'settings',label:'الإعدادات',icon:'⚙',group:'النظام'}
]
const metrics=[{key:'orders',label:'إجمالي الطلبات',path:'/api/v1/admin/orders?page=1&pageSize=1',icon:'▤'},{key:'customers',label:'العملاء',path:'/api/v1/admin/customers?page=1&pageSize=1',icon:'♙'},{key:'quotes',label:'طلبات التسعير',path:'/api/v1/admin/service-requests?page=1&pageSize=1',icon:'☷'},{key:'subscriptions',label:'الاشتراكات',path:'/api/v1/admin/subscriptions?page=1&pageSize=1',icon:'↻'}]
function unpack<T>(v:T|Envelope<T>){return v&&typeof v==='object'&&'data'in v?v as Envelope<T>:{data:v as T}}
function val(v:unknown){if(v===null||v===undefined||v==='')return '—';if(typeof v==='boolean')return v?'نعم':'لا';return typeof v==='object'?JSON.stringify(v):String(v)}
function title(row:Row){return val(row.name??row.title??row.metric??row.orderNumber??row.email??row.id)}
function toLocalDateTime(value:unknown){
 if(!value)return ''
 const date=new Date(String(value))
 if(Number.isNaN(date.getTime()))return String(value).slice(0,16)
 return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
type TemplateFile = { id: string; filename: string; size: number; uploadedAt?: string }
function ProductFiles({ productId }: { productId: string }) {
  const [files, setFiles] = useState<TemplateFile[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const load = useCallback(async () => {
    try {
      const response = await api.get<{ data: TemplateFile[] }>('/api/v1/admin/products/' + encodeURIComponent(productId) + '/files')
      setFiles(response.data.data ?? [])
    } catch (error) { setMessage(error instanceof Error ? error.message : 'تعذر تحميل ملفات القالب') }
  }, [productId])
  useEffect(() => { void load() }, [load])
  async function upload(file: File) {
    if (file.size > 50 * 1024 * 1024) { setMessage('الحد الأقصى لحجم الملف 50 ميجابايت.'); return }
    if (!/\.(zip|pdf)$/i.test(file.name)) { setMessage('الصيغ المدعومة هي ZIP وPDF فقط.'); return }
    const body = new FormData()
    body.append('file', file)
    setBusy(true)
    setMessage('')
    try {
      await api.post('/api/v1/admin/products/' + encodeURIComponent(productId) + '/files', body)
      setMessage('تم رفع الملف إلى التخزين الخاص.')
      await load()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'تعذر رفع الملف') }
    finally { setBusy(false) }
  }
  return <section className="ad-panel ad-editor">
    <div className="ad-panel-head"><h2>ملفات القالب والتنزيلات</h2><span>تخزين خاص · ZIP / PDF · حتى 50 MB</span></div>
    <label>رفع ملف جديد<input type="file" accept=".zip,.pdf,application/zip,application/pdf" disabled={busy} onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file); event.currentTarget.value = '' }} /></label>
    {busy && <p>جارٍ رفع الملف…</p>}
    {message && <p role="status">{message}</p>}
    {files.length ? <ul>{files.map(file => <li key={file.id}>{file.filename} — {(file.size / 1024 / 1024).toFixed(2)} MB</li>)}</ul> : <p>لا توجد ملفات مرفوعة لهذا القالب بعد.</p>}
  </section>
}

export function AdminApp(){
 const [section,setSection]=useState<Section>('overview'),[drawer,setDrawer]=useState(false),[admin,setAdmin]=useState<Row|null>(null),[checked,setChecked]=useState(false)
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[authError,setAuthError]=useState('')
 const [rows,setRows]=useState<Row[]>([]),[total,setTotal]=useState(0),[page,setPage]=useState(1),[search,setSearch]=useState('')
 const [loading,setLoading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const [editing,setEditing]=useState<Row|null>(null),[creating,setCreating]=useState(false),[values,setValues]=useState<Record<string,string>>({})
 const [counts,setCounts]=useState<Record<string,number|null>>({}),[metricsBusy,setMetricsBusy]=useState(false)
 const [categoryOptions,setCategoryOptions]=useState<{value:string;label:string}[]>([]),[imageUploading,setImageUploading]=useState(false)
 const [broadcastTitle,setBroadcastTitle]=useState(''),[broadcastMessage,setBroadcastMessage]=useState(''),[broadcastBusy,setBroadcastBusy]=useState(false)
 const [bannerPreviewMode,setBannerPreviewMode]=useState<'desktop'|'mobile'>('desktop')
 const configured=!!getApiBaseUrl(),resource=resources[section],groups=[...new Set(nav.map(x=>x.group))]
 const session=useCallback(async()=>{if(!configured){setChecked(true);return}try{const r=await api.get<Row>('/api/v1/admin/auth/me');setAdmin(unpack(r.data).data)}catch{setAdmin(null)}finally{setChecked(true)}},[configured])
 useEffect(()=>{void session()},[session])
 const load=useCallback(async()=>{if(!admin||!resource)return;setLoading(true);setError('');try{const q=new URLSearchParams({page:String(page),pageSize:'20'});if(search.trim())q.set('search',search.trim());const r=await api.get<Row[]|Envelope<Row[]>|Record<string,unknown>>(resource.path+'?'+q);const x=unpack(r.data);if(section==='storeSettings'&&x.data&&typeof x.data==='object'&&!Array.isArray(x.data)){const row={...(x.data as Record<string,unknown>),id:'store-settings'} as Row;setRows(Object.keys(x.data as object).length?[row]:[]);setTotal(Object.keys(x.data as object).length?1:0)}else{setRows(Array.isArray(x.data)?x.data as Row[]:[]);setTotal(x.meta?.total??(Array.isArray(x.data)?x.data.length:0))}}catch(e){setRows([]);setTotal(0);setError(e instanceof Error?e.message:'تعذر تحميل البيانات')}finally{setLoading(false)}},[admin,resource,page,search])
 useEffect(()=>{void load()},[load])
 useEffect(()=>{if(!admin||section!=='products')return;let cancelled=false;void api.get<Row[]|Envelope<Row[]>>('/api/v1/admin/categories?page=1&pageSize=100').then(r=>{const x=unpack(r.data);if(!cancelled)setCategoryOptions((Array.isArray(x.data)?x.data:[]).flatMap(row=>row.id&&row.name?[{value:String(row.id),label:String(row.name)}]:[]))}).catch(()=>{if(!cancelled)setCategoryOptions([])});return()=>{cancelled=true}},[admin,section])
 const loadCounts=useCallback(async()=>{if(!admin)return;setMetricsBusy(true);const pairs=await Promise.all(metrics.map(async m=>{try{const r=await api.get<Row[]|Envelope<Row[]>>(m.path);const x=unpack(r.data);return [m.key,x.meta?.total??(Array.isArray(x.data)?x.data.length:0)] as const}catch{return [m.key,null] as const}}));setCounts(Object.fromEntries(pairs));setMetricsBusy(false)},[admin])
 useEffect(()=>{if(section==='overview')void loadCounts()},[section,loadCounts])
 async function uploadResourceImage(file:File,fieldKey='imageUrl'){
  if(file.size>4*1024*1024){setError('حجم الصورة يتجاوز الحد الأقصى 4 ميجابايت.');return}
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setError('الصيغ المدعومة هي JPG وPNG وWebP فقط.');return}
  const form=new FormData();form.append('file',file)
  const endpoint=section==='banners'?'/api/v1/admin/content/banner-images':'/api/v1/admin/product-images'
  setImageUploading(true);setError('');setNotice('')
  try{
   const response=await api.post<{data:{id:string;url:string}}>(endpoint,form)
   setValues(current=>({...current,[fieldKey]:response.data.data.url}))
   setNotice(section==='banners'?'تم رفع صورة البنر وحفظها في قاعدة البيانات':'تم رفع الصورة وحفظها في قاعدة البيانات')
  }
  catch(e){setError(e instanceof Error?e.message:'تعذر رفع الصورة')}
  finally{setImageUploading(false)}
 }
 async function login(e:FormEvent){e.preventDefault();setLoading(true);setAuthError('');try{const r=await api.post<Row>('/api/v1/admin/auth/login',{email,password});setAdmin(unpack(r.data).data);setPassword('')}catch(e){setAuthError(e instanceof Error?e.message:'تعذر تسجيل الدخول')}finally{setLoading(false)}}
 async function logout(){try{await api.post('/api/v1/admin/auth/logout')}catch{}setAdmin(null);setRows([]);setSection('overview')}
 function newRecord(){
  setCreating(true);setEditing(null)
  const initial=Object.fromEntries((resource?.fields??[]).map(f=>[f.key,'']))
  if(section==='banners'){
   initial.position=String(total+1)
   initial.placement='hero';initial.desktopAspectRatio='16:9';initial.mobileAspectRatio='3:4';initial.containerWidth='contained';initial.borderRadius='24';initial.contentAlignment='start';initial.imageFit='cover';initial.imagePosition='center';initial.showArrows='true';initial.showDots='true';initial.autoPlay='true';initial.autoPlaySeconds='7';initial.marginTop='24';initial.marginBottom='32'
   initial.status='active'
   initial.primaryTarget='templates'
   initial.secondaryTarget='services'
  }
  setValues(initial)
 }
 function editRecord(row:Row){setEditing(row);setCreating(false);const defaults:Record<string,unknown>={placement:'hero',desktopAspectRatio:'16:9',mobileAspectRatio:'3:4',containerWidth:'contained',borderRadius:24,contentAlignment:'start',imageFit:'cover',imagePosition:'center',showArrows:true,showDots:true,autoPlay:true,autoPlaySeconds:7,marginTop:24,marginBottom:32};setValues(Object.fromEntries((resource?.fields??[]).map(f=>{const value=row[f.key]===undefined?(section==='banners'?(defaults[f.key]??''):''):row[f.key];return [f.key,f.key==='messages'?JSON.stringify(value??[],null,2):f.type==='datetime-local'?toLocalDateTime(value):Array.isArray(value)?value.join('\n'):String(value??'')]})))}
 async function save(e:FormEvent){
  e.preventDefault();if(!resource)return
  if(section==='banners'&&values.startsAt&&values.endsAt&&new Date(values.endsAt).getTime()<=new Date(values.startsAt).getTime()){
   setError('موعد انتهاء البنر يجب أن يكون بعد موعد بدايته.');return
  }
  const body:Record<string,unknown>={}
  for(const f of resource.fields??[]){
   if(section==='support'&&(f.key==='messages'||f.key==='reply'))continue
   const v=values[f.key]??''
   body[f.key]=f.type==='number'?(v===''?null:Number(v))
    :f.type==='datetime-local'?(v?new Date(v).toISOString():null)
    :f.key==='features'||f.key==='enFeatures'?v.split(/\r?\n/).map(item=>item.trim()).filter(Boolean)
    :v==='true'?true:v==='false'?false:v
  }
  setLoading(true);setError('')
  try{
   if(editing?.id!==undefined && section==='support' && String(values.reply??'').trim()){
    await api.post('/api/v1/admin/support-tickets/'+encodeURIComponent(String(editing.id))+'/messages',{message:String(values.reply).trim()})
    if(body.status!=='closed'&&body.status!=='resolved')body.status='waiting_customer'
   }
   if(section==='storeSettings')await api.put(resource.path,body)
   else if(editing?.id!==undefined)await api.patch(resource.path+'/'+encodeURIComponent(String(editing.id)),body)
   else await api.post(resource.path,body)
   setCreating(false);setEditing(null);setNotice('تم حفظ التغييرات');await load()
  }catch(e){setError(e instanceof Error?e.message:'تعذر الحفظ')}
  finally{setLoading(false)}
 }
 async function sendBroadcast(e:FormEvent){
  e.preventDefault()
  if(!broadcastTitle.trim()||!broadcastMessage.trim())return
  setBroadcastBusy(true);setError('');setNotice('')
  try{
   const response=await api.post<{data:{sent:number}}>('/api/v1/admin/notifications/broadcast',{title:broadcastTitle.trim(),message:broadcastMessage.trim()})
   setNotice('تم إرسال الإشعار إلى '+response.data.data.sent+' حساب عميل')
   setBroadcastTitle('');setBroadcastMessage('')
  }catch(e){setError(e instanceof Error?e.message:'تعذر إرسال الإشعار')}
  finally{setBroadcastBusy(false)}
 }
 async function markNotificationRead(row:Row){
  if(row.id===undefined||row.isRead===true)return
  setLoading(true);setError('')
  try{await api.post('/api/v1/admin/notifications/'+encodeURIComponent(String(row.id))+'/read',{});setNotice('تم تحديث حالة الإشعار');await load()}
  catch(e){setError(e instanceof Error?e.message:'تعذر تحديث الإشعار')}
  finally{setLoading(false)}
 }
 async function remove(row:Row){if(!resource||row.id===undefined||!window.confirm('تأكيد حذف هذا السجل؟'))return;setLoading(true);try{await api.delete(resource.path+'/'+encodeURIComponent(String(row.id)));setNotice('تم حذف السجل');await load()}catch(e){setError(e instanceof Error?e.message:'تعذر الحذف')}finally{setLoading(false)}}
 async function toggleBannerStatus(row:Row){
  if(!resource||row.id===undefined)return
  const body=Object.fromEntries(Object.entries(row).filter(([key])=>!['id','createdAt','updatedAt'].includes(key)))
  const currentStatus=String(row.status??'draft').toLowerCase()
  body.status=currentStatus==='active'||currentStatus==='published'?'draft':'active'
  setLoading(true);setError('')
  try{
   await api.patch(resource.path+'/'+encodeURIComponent(String(row.id)),body)
   setNotice(body.status==='active'?'تم نشر البنر':'تم إيقاف البنر')
   await load()
  }catch(e){setError(e instanceof Error?e.message:'تعذر تحديث حالة البنر')}
  finally{setLoading(false)}
 }
 const shown=useMemo(()=>rows,[rows]),pages=Math.max(1,Math.ceil(total/20)),active=nav.find(x=>x.key===section)?.label
 if(!configured)return <main className="ad-setup" dir="rtl"><section><b className="ad-logo">W.</b><h1>تهيئة لوحة WEBORA</h1><p>أضف متغير البيئة <code>VITE_API_BASE_URL</code> إلى إعدادات البناء في Render، ثم نفّذ واجهات الإدارة الموضحة في عقد التكامل.</p><a href="https://github.com/WWW-Alhnani-COM/WEBORA/blob/feat/webora-admin-frontend/docs/ADMIN_BACKEND_CONTRACTS.md">وثيقة عقود Backend ↗</a><small>لا يتم عرض بيانات أو إحصاءات تجريبية.</small></section></main>
 if(!checked)return <main className="ad-loading" dir="rtl">جارٍ التحقق من جلسة الإدارة…</main>
 if(!admin)return <main className="ad-login" dir="rtl"><form onSubmit={login}><b className="ad-logo">W.</b><small>WEBORA CONTROL CENTER</small><h1>تسجيل دخول الإدارة</h1><p>أدخل بيانات حساب الإدارة للوصول إلى لوحة التحكم.</p>{authError&&<div className="ad-error">{authError}</div>}<label>البريد الإلكتروني<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>كلمة المرور<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="ad-primary" disabled={loading}>{loading?'جارٍ التحقق…':'تسجيل الدخول'}</button><a href="/">العودة إلى المتجر</a></form></main>
 return <div className="ad-shell" dir="rtl">
 <aside className={drawer?'ad-sidebar open':'ad-sidebar'}><div className="ad-brand"><b className="ad-logo">W.</b><div><strong>WEBORA</strong><small>لوحة الإدارة</small></div><button className="ad-close" onClick={()=>setDrawer(false)}>×</button></div><nav>{groups.map(g=><div className="ad-group" key={g}><small>{g}</small>{nav.filter(n=>n.group===g).map(n=><button key={n.key} className={section===n.key?'active':''} onClick={()=>{setSection(n.key);setPage(1);setSearch('');setCreating(false);setEditing(null);setDrawer(false)}}><span>{n.icon}</span>{n.label}</button>)}</div>)}</nav><div className="ad-user"><b>{val(admin.name??admin.email).slice(0,1)}</b><span>{val(admin.name??admin.email)}<small>{val(admin.email)}</small></span><button onClick={logout}>تسجيل الخروج ↗</button></div></aside>
 {drawer&&<button className="ad-overlay" onClick={()=>setDrawer(false)} aria-label="إغلاق القائمة"/>}
 <main className="ad-main"><header className="ad-top"><button className="ad-menu" onClick={()=>setDrawer(true)}>☰</button><span>لوحة الإدارة　/　<strong>{active}</strong></span><div><i/> متصل <a href="/" target="_blank" rel="noreferrer">عرض المتجر ↗</a></div></header>
 <section className="ad-content">{notice&&<div className="ad-success">{notice}<button onClick={()=>setNotice('')}>×</button></div>}{error&&<div className="ad-error">{error}<button onClick={()=>setError('')}>×</button></div>}
 {section==='overview'&&<><div className="ad-heading"><div><small>WEBORA WORKSPACE</small><h1>نظرة عامة</h1><p>ملخص مباشر للبيانات المسترجعة من الخادم.</p></div><button className="ad-secondary" onClick={()=>void loadCounts()}>↻ تحديث</button></div><div className="ad-metrics">{metrics.map(m=><article key={m.key}><span>{m.icon}</span><p>{m.label}</p><b>{metricsBusy?'…':counts[m.key]===null||counts[m.key]===undefined?'—':counts[m.key]}</b><small>وفق استجابة API</small></article>)}</div><div className="ad-panel"><h2>الوصول السريع</h2><div className="ad-shortcuts">{nav.filter(n=>['orders','products','quotes','customers','invoices','support'].includes(n.key)).map(n=><button key={n.key} onClick={()=>setSection(n.key)}>{n.icon}　{n.label}　←</button>)}</div></div></>}
 {resource&&<><div className="ad-heading"><div><small>MANAGEMENT WORKSPACE</small><h1>{resource.title}</h1><p>إدارة البيانات من خلال واجهات الخادم.</p></div>{resource.editable&&!creating&&!editing&&<button className="ad-primary" onClick={newRecord}>＋ إضافة جديد</button>}</div>
 {section==='notifications'&&<form className="ad-panel ad-editor ad-broadcast" onSubmit={sendBroadcast}><div className="ad-panel-head"><h2>إرسال إشعار لجميع العملاء</h2><span>داخل الموقع فقط</span></div><div className="ad-fields"><label>عنوان الإشعار<input required maxLength={120} value={broadcastTitle} onChange={e=>setBroadcastTitle(e.target.value)} placeholder="مثال: تحديث جديد في المتجر"/></label><label className="wide">نص الإشعار<textarea required maxLength={2000} rows={4} value={broadcastMessage} onChange={e=>setBroadcastMessage(e.target.value)} placeholder="اكتب الرسالة التي ستظهر لجميع العملاء…"/></label></div><div className="ad-actions"><button className="ad-primary" disabled={broadcastBusy}>{broadcastBusy?'جارٍ الإرسال…':'إرسال لجميع العملاء'}</button></div></form>}
 {(creating||editing)?<form className="ad-panel ad-editor" onSubmit={save}><div className="ad-panel-head"><h2>{creating?'إضافة سجل':'تعديل السجل'}</h2><button type="button" className="ad-secondary" onClick={()=>{setCreating(false);setEditing(null)}}>إلغاء</button></div><div className="ad-fields">{(resource.fields??[]).map(f=><label key={f.key} className={f.type==='textarea'||f.type==='file'?'wide':''}>{f.label}{f.type==='file'?<div className='ad-file-field'><input type='file' accept='image/jpeg,image/png,image/webp' onChange={e=>{const file=e.target.files?.[0];if(file)void uploadResourceImage(file,f.key)}}/><small>JPG أو PNG أو WebP · الحد الأقصى 4 ميجابايت</small>{values[f.key]&&<><a href={resolveApiAssetUrl(String(values[f.key]))} target='_blank' rel='noreferrer'>عرض الصورة المحفوظة ↗</a><img className='ad-upload-preview' src={resolveApiAssetUrl(String(values[f.key]))} alt='معاينة صورة البنر' /></>}{imageUploading&&<small>جارٍ رفع الصورة…</small>}</div>:f.type==='textarea'?<textarea rows={4} required={f.required} value={values[f.key]??''} onChange={e=>setValues(v=>({...v,[f.key]:e.target.value}))}/>:f.type==='select'?<select required={f.required} value={values[f.key]??''} onChange={e=>setValues(v=>({...v,[f.key]:e.target.value}))}><option value=''>اختر…</option>{(f.key==='categoryId'?categoryOptions:f.options??[]).map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select>:<input type={f.type==='number'?'number':f.type==='datetime-local'?'datetime-local':'text'} min={f.type==='number'?(f.key==='position'?'1':'0'):undefined} required={f.required} value={values[f.key]??''} onChange={e=>setValues(v=>({...v,[f.key]:e.target.value}))}/>}</label>)}</div>{section==='products'&&editing?.id&&<ProductFiles productId={String(editing.id)}/>}{section==='banners'&&<><div className="ad-banner-preview-switch"><button type="button" className={bannerPreviewMode==='desktop'?'ad-primary':'ad-secondary'} onClick={()=>setBannerPreviewMode('desktop')}>معاينة الكمبيوتر</button><button type="button" className={bannerPreviewMode==='mobile'?'ad-primary':'ad-secondary'} onClick={()=>setBannerPreviewMode('mobile')}>معاينة الجوال</button></div><div className={'ad-banner-editor-preview '+(bannerPreviewMode==='mobile'?'is-mobile':'is-desktop')} dir="rtl" style={{aspectRatio:(bannerPreviewMode==='mobile'?values.mobileAspectRatio:values.desktopAspectRatio)==='custom'?'auto':String(bannerPreviewMode==='mobile'?(values.mobileAspectRatio||'3:4'):(values.desktopAspectRatio||'16:9')).replace(':',' / '),height:(bannerPreviewMode==='mobile'?values.mobileAspectRatio:values.desktopAspectRatio)==='custom'?(Number(bannerPreviewMode==='mobile'?values.mobileHeight:values.desktopHeight)||(bannerPreviewMode==='mobile'?420:560))+'px':undefined,maxWidth:bannerPreviewMode==='mobile'?'360px':'100%'}}><div className="ad-banner-preview-content"><small>{values.eyebrow||'النص العلوي للبنر'}</small><h3>{values.title||'عنوان البنر الرئيسي'}<span>{values.accent||'النص المميز'}</span></h3><p>{values.description||'سيظهر وصف البنر هنا بعد إدخاله.'}</p><div><b>{values.primaryLabel||'الزر الأساسي'}</b>{values.secondaryLabel&&<span>{String(values.secondaryLabel)}</span>}</div></div>{(values.imageUrl||values.mobileImageUrl)&&<img src={resolveApiAssetUrl(String(bannerPreviewMode==='mobile'?(values.mobileImageUrl||values.imageUrl):(values.imageUrl||values.mobileImageUrl)))} alt={String(values.imageAlt||'معاينة البنر')}/>}<small className='ad-banner-preview-meta'>موضع: {values.placement||'hero'} · كمبيوتر: {values.desktopAspectRatio||'16:9'} · جوال: {values.mobileAspectRatio||'3:4'}</small></div></>}<div className="ad-actions"><button className="ad-primary" disabled={loading||imageUploading}>{imageUploading?'جارٍ رفع الصورة…':loading?'جارٍ الحفظ…':'حفظ التغييرات'}</button><button type="button" className="ad-secondary" onClick={()=>{setCreating(false);setEditing(null)}}>إلغاء</button></div></form>
 :<div className="ad-panel"><div className="ad-toolbar"><div><b>{resource.title}</b><small>{total} سجل</small></div><div className="ad-search"><input placeholder="بحث…" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/><button onClick={()=>void load()}>بحث</button></div></div><div className="ad-table-wrap">
 {loading?<div className="ad-empty">جارٍ تحميل البيانات…</div>:shown.length===0?<div className="ad-empty"><b>لا توجد بيانات لعرضها</b><span>ستظهر السجلات هنا عند توفرها في الخادم.</span></div>:
 section==='banners'?<table className="ad-banner-table">
  <thead><tr><th>المعاينة</th><th>الشريحة</th><th>الموضع والمقاس</th><th>الأزرار</th><th>الترتيب</th><th>فترة العرض</th><th>الحالة</th><th>إجراءات</th></tr></thead>
  <tbody>{shown.map((row,i)=><tr key={String(row.id??i)}>
   <td>{row.imageUrl?<img className="ad-banner-thumb" src={resolveApiAssetUrl(String(row.imageUrl))} alt={String(row.imageAlt??row.title??'')}/>:<span className="ad-banner-thumb-fallback">W.</span>}</td>
   <td><b>{val(row.title)}</b><small>{val(row.titleEn)}</small><small>#{val(row.id)}</small></td>
   <td><small>{val(row.placement??'hero')}</small><small>كمبيوتر: {val(row.desktopAspectRatio??'16:9')}</small><small>جوال: {val(row.mobileAspectRatio??'3:4')}</small></td>
   <td><b>{val(row.primaryLabel)}</b><small>{val(row.primaryTarget)}</small><small>{row.secondaryLabel?String(row.secondaryLabel):'—'}</small></td>
   <td>{val(row.position)}</td>
   <td><small>من: {val(row.startsAt)}</small><small>إلى: {val(row.endsAt)}</small></td>
   <td><span className={String(row.status).toLowerCase()==='active'||String(row.status).toLowerCase()==='published'?'ad-status ad-status-active':'ad-status ad-status-draft'}>{String(row.status).toLowerCase()==='active'||String(row.status).toLowerCase()==='published'?'منشور':'مسودة / متوقف'}</span></td>
   <td><div className="ad-row-actions"><button onClick={()=>editRecord(row)}>تعديل</button><button onClick={()=>void toggleBannerStatus(row)}>{String(row.status).toLowerCase()==='active'||String(row.status).toLowerCase()==='published'?'إيقاف':'نشر'}</button><button onClick={()=>void remove(row)}>حذف</button></div></td>
  </tr>)}</tbody>
 </table>:
 <table><thead><tr><th>السجل</th>{Object.keys(shown[0]).filter(k=>!['id','name','title'].includes(k)).slice(0,5).map(k=><th key={k}>{k}</th>)}<th>إجراءات</th></tr></thead><tbody>{shown.map((row,i)=><tr key={String(row.id??i)}><td><b>{title(row)}</b><small>#{val(row.id)}</small></td>{Object.keys(shown[0]).filter(k=>!['id','name','title'].includes(k)).slice(0,5).map(k=><td key={k}>{val(row[k])}</td>)}<td>{(resource.editable||section==='notifications')&&<div className="ad-row-actions">{resource.editable&&<><button onClick={()=>editRecord(row)}>تعديل</button><button onClick={()=>void remove(row)}>حذف</button></>}{section==='notifications'&&row.isRead!==true&&<button onClick={()=>void markNotificationRead(row)}>تحديد كمقروء</button>}</div>}</td></tr>)}</tbody></table>}
 </div><div className="ad-pagination"><span>صفحة {page} من {pages}</span><div><button disabled={page<=1||loading} onClick={()=>setPage(p=>p-1)}>السابق</button><button disabled={page>=pages||loading} onClick={()=>setPage(p=>p+1)}>التالي</button></div></div></div>}</>}
 {section==='settings'&&<><div className="ad-heading"><div><small>SYSTEM CONFIGURATION</small><h1>الإعدادات</h1><p>حالة تكامل الواجهة.</p></div></div><div className="ad-panel ad-settings"><h2>اتصال API</h2><p><span>عنوان الخادم</span><code>{getApiBaseUrl()}</code></p><p><span>الجلسة</span><b>HttpOnly cookies · credentials include</b></p><p><span>المستخدم</span><b>{val(admin.email)}</b></p><a href="https://github.com/WWW-Alhnani-COM/WEBORA/blob/feat/webora-admin-frontend/docs/ADMIN_BACKEND_CONTRACTS.md">وثيقة تكامل Backend ↗</a></div></>}
 </section><footer className="ad-footer">WEBORA Admin Workspace <span>واجهة الإدارة · {new Date().getFullYear()}</span></footer></main></div>
}
