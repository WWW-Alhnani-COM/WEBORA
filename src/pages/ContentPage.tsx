import { useEffect, useState, type FormEvent } from 'react'
import { useStorefront } from '../state/StorefrontContext'
import { api, apiPaths, getApiBaseUrl } from '../lib/api'

type LegalSection = { title: string; body: string[] }

const legalCopy: Record<'privacy' | 'terms' | 'licenses' | 'refunds', { ar: LegalSection[]; en: LegalSection[] }> = {
  privacy: {
    ar: [
      { title: 'المعلومات التي قد نجمعها', body: ['قد نطلب بيانات التواصل مثل الاسم والبريد الإلكتروني ورقم الجوال عند إنشاء الحساب أو طلب خدمة أو إتمام شراء.', 'قد تُعالج بيانات الطلبات والفواتير وسجل التواصل لتقديم الخدمات وإدارة الحسابات والدعم.', 'قد تجمع سجلات تقنية أساسية مثل نوع المتصفح وعنوان IP ووقت الطلب لأغراض الأمان وتشخيص الأعطال.'] },
      { title: 'كيف نستخدم المعلومات', body: ['لتنفيذ الطلبات وتقديم المنتجات والخدمات والرد على الاستفسارات.', 'لإدارة الحسابات وإتاحة التنزيلات والفواتير والاشتراكات المرتبطة بالعميل.', 'لتحسين أداء الموقع وحمايته والوفاء بالالتزامات النظامية عند انطباقها.'] },
      { title: 'مشاركة البيانات وحمايتها', body: ['لا تُباع البيانات الشخصية. وقد تتم مشاركتها بالقدر اللازم مع مزودي الاستضافة والدفع والبريد والخدمات التقنية الذين يساعدون في تشغيل الخدمة، أو عندما يفرض النظام ذلك.', 'نستخدم تدابير تقنية وتنظيمية مناسبة لحماية المعلومات، ولا توجد وسيلة نقل أو تخزين إلكتروني يمكن ضمان أمنها المطلق.'] },
      { title: 'حقوقك ومدة الاحتفاظ', body: ['يمكنك طلب الوصول إلى بياناتك أو تصحيحها أو حذفها أو الاعتراض على بعض أوجه معالجتها، وفق الأنظمة المطبقة والاستثناءات النظامية.', 'نحتفظ بالمعلومات للمدة اللازمة لتحقيق الأغراض الموضحة أو للوفاء بالالتزامات المحاسبية والنظامية وتسوية النزاعات.'] },
      { title: 'ملفات تعريف الارتباط والتحديثات', body: ['قد تُستخدم ملفات ضرورية لتشغيل الموقع وحفظ تفضيلاتك وتحسين التجربة. ويمكن التحكم في ملفات المتصفح من إعداداته.', 'قد نحدّث هذه السياسة عند تغير الخدمات أو المتطلبات. سيظهر تاريخ آخر تحديث في هذه الصفحة عند اعتماد النسخة المنشورة.'] },
    ],
    en: [
      { title: 'Information we may collect', body: ['Contact details such as your name, email address, and phone number when you create an account, request a service, or place an order.', 'Order, invoice, and support records needed to provide services and manage customer accounts.', 'Basic technical logs, such as browser type, IP address, and request time, for security and troubleshooting.'] },
      { title: 'How information is used', body: ['To fulfil orders, provide products and services, and respond to inquiries.', 'To manage accounts and provide customer downloads, invoices, and subscriptions.', 'To improve site performance, protect the service, and meet applicable legal obligations.'] },
      { title: 'Sharing and security', body: ['Personal information is not sold. It may be shared only as needed with hosting, payment, email, and technical service providers, or where required by law.', 'Appropriate technical and organizational safeguards are used. No electronic transmission or storage method can be guaranteed to be completely secure.'] },
      { title: 'Your rights and retention', body: ['You may request access, correction, or deletion of your information, or object to certain processing, subject to applicable law and its exceptions.', 'Information is retained for as long as needed for the stated purposes or to meet accounting, legal, and dispute-resolution requirements.'] },
      { title: 'Cookies and updates', body: ['Essential cookies may be used to operate the site, remember preferences, and improve the experience. Browser settings can control cookies.', 'This policy may be updated as services or requirements change. The publication date should be added when the approved version is released.'] },
    ],
  },
  terms: {
    ar: [
      { title: 'نطاق الخدمة', body: ['توفر ويبورا قوالب رقمية وخدمات تصميم وتطوير مواقع وتطبيقات وأنظمة، إضافة إلى باقات استضافة وخدمات رقمية أخرى بحسب وصف كل عرض.', 'توضح صفحة المنتج أو عرض السعر نطاق التسليم والمخرجات والمدة والتكلفة وأي متطلبات خاصة. ولا تُعد المحادثات أو المواد التسويقية بديلاً عن اتفاق مكتوب عند الحاجة.'] },
      { title: 'الطلبات والأسعار والدفع', body: ['تُعرض الأسعار بالريال السعودي ما لم يُذكر خلاف ذلك، وقد تتغير قبل تأكيد الطلب. ويُعتمد السعر النهائي الموضح في ملخص الطلب أو عرض السعر المقبول.', 'لا يُعد الطلب مدفوعاً إلا بعد تأكيد مزود الدفع أو استلام المبلغ بالطريقة المعتمدة. وتصدر مستندات الطلب وفق البيانات التي يقدمها العميل.'] },
      { title: 'التزامات العميل', body: ['يلتزم العميل بتقديم معلومات صحيحة، وامتلاك الحقوق اللازمة للمواد والشعارات والمحتوى الذي يرسله، ومراجعة متطلبات المشروع واعتماد المخرجات ضمن المراحل المتفق عليها.', 'لا يجوز استخدام الخدمات أو المنتجات في نشاط مخالف للأنظمة أو ينتهك حقوق الآخرين.'] },
      { title: 'الملكية الفكرية والترخيص', body: ['تبقى حقوق الأدوات والمكونات والمواد السابقة التي تملكها ويبورا أو أطرافها محفوظة لأصحابها.', 'يحدد وصف المنتج أو الاتفاق المكتوب نطاق الترخيص الممنوح للعميل، بما في ذلك الاستخدام والتعديل وإعادة التوزيع إن سُمح بذلك صراحة.'] },
      { title: 'المسؤولية والتعديلات', body: ['تُبذل عناية مهنية معقولة في تنفيذ الخدمات، ولا يُضمن توفر الموقع دون انقطاع أو خلوه من جميع الأخطاء أو توافقه مع كل بيئة خارج نطاق الاتفاق.', 'تُعالج طلبات التعديل والدعم وفق النطاق والمدة الموضحين في وصف المنتج أو الاتفاق. وأي عمل إضافي قد يتطلب عرض سعر منفصلاً.'] },
      { title: 'التواصل وتسوية النزاعات', body: ['للاستفسارات المتعلقة بهذه الشروط يمكن التواصل عبر قناة واتساب الموضحة في الموقع.', 'تخضع العلاقة للأنظمة ذات الصلة المعمول بها، مع مراعاة حقوق المستهلك والالتزامات النظامية التي لا يجوز الاتفاق على استبعادها.'] },
    ],
    en: [
      { title: 'Scope of services', body: ['WEBORA offers digital templates, website and application design and development, business systems, hosting plans, and other digital services as described in each offer.', 'The product page or accepted quotation defines deliverables, scope, timeline, price, and any special requirements. Marketing material or informal messages do not replace a written agreement where one is required.'] },
      { title: 'Orders, prices, and payment', body: ['Prices are shown in Saudi riyals unless stated otherwise and may change before an order is confirmed. The final amount is the one shown in the accepted quote or order summary.', 'An order is considered paid only after confirmation by the payment provider or receipt through an approved method. Order documents are issued using the details supplied by the customer.'] },
      { title: 'Customer responsibilities', body: ['Customers must provide accurate information, hold the necessary rights to submitted materials and content, and review and approve project deliverables at the agreed stages.', 'Services and products may not be used for unlawful purposes or to infringe another party’s rights.'] },
      { title: 'Intellectual property and licence', body: ['Rights to pre-existing tools, components, and materials owned by WEBORA or third parties remain with their respective owners.', 'The product description or written agreement defines the licence granted to the customer, including use, modification, and redistribution where expressly permitted.'] },
      { title: 'Liability and revisions', body: ['Services are delivered with reasonable professional care. Continuous availability, zero defects, or compatibility with environments outside the agreed scope are not guaranteed.', 'Revisions and support follow the scope and period stated in the product description or agreement. Additional work may require a separate quotation.'] },
      { title: 'Contact and disputes', body: ['Questions about these terms can be sent through the WhatsApp contact channel shown on the website.', 'The relationship is governed by applicable laws and regulations, without limiting mandatory consumer rights or obligations that cannot be excluded by agreement.'] },
    ],
  },
  licenses: {
    ar: [
      { title: 'ترخيص المنتجات الرقمية', body: ['يمنح شراء القالب حق استخدامه وفق نوع الترخيص المحدد في صفحة المنتج أو الفاتورة.', 'ما لم ينص الترخيص صراحة على خلاف ذلك، لا يجوز إعادة بيع ملفات القالب أو نشرها أو توزيعها كمنتج مستقل أو منح طرف آخر حق الوصول إليها.', 'لا تنتقل حقوق العلامات التجارية أو الصور أو الخطوط أو المكتبات التابعة لأطراف ثالثة إلا وفق تراخيص أصحابها.'] },
      { title: 'التخصيص والاستخدام التجاري', body: ['يجوز تخصيص القالب للمشروع الذي تم شراؤه من أجله ضمن حدود الترخيص.', 'قد تتطلب المشاريع المتعددة أو إعادة الاستخدام لعملاء مختلفين ترخيصاً إضافياً بحسب وصف المنتج.'] },
      { title: 'الخدمات المخصصة', body: ['تحدد اتفاقية المشروع ملكية الشيفرة والمخرجات المخصصة وحقوق الاستخدام والتسليم، مع استثناء الأدوات والمكونات السابقة ومكتبات الأطراف الثالثة.', 'يجب على العميل الالتزام بتراخيص البرمجيات والخطوط والوسائط الخارجية المستخدمة في مشروعه.'] },
    ],
    en: [
      { title: 'Digital product licence', body: ['Purchasing a template grants the right to use it under the licence stated on the product page or invoice.', 'Unless the licence expressly states otherwise, template files may not be resold, republished, distributed as a standalone product, or shared with another party.', 'Third-party trademarks, images, fonts, and libraries remain subject to their respective owners’ licences.'] },
      { title: 'Customization and commercial use', body: ['A template may be customized for the project for which it was purchased, within the licence scope.', 'Multiple projects or reuse for different clients may require an additional licence as described on the product page.'] },
      { title: 'Custom services', body: ['The project agreement defines ownership of custom code and deliverables and the applicable usage and handover rights, excluding pre-existing tools, components, and third-party libraries.', 'Customers must comply with licences for external software, fonts, and media used in their projects.'] },
    ],
  },
  refunds: {
    ar: [
      { title: 'تقديم طلب الاسترداد', body: ['يمكن للعميل التواصل مع ويبورا عبر واتساب مع رقم الطلب وسبب الطلب وأي مستندات تدعم الحالة.', 'تتم مراجعة كل حالة وفق نوع المنتج أو الخدمة وحالة التنفيذ وشروط العرض والأنظمة المطبقة.'] },
      { title: 'المنتجات الرقمية', body: ['قد تكون المنتجات الرقمية التي تم تسليم ملفاتها أو إتاحة تنزيلها غير قابلة للاسترداد بعد التسليم، إلا إذا كان المنتج معيباً أو لم يطابق وصفه أو أوجب النظام خلاف ذلك.', 'إذا تعذر الوصول إلى الملفات بسبب خلل من جانب الخدمة، يتم التحقق من المشكلة ومعالجتها أو تقديم حل مناسب وفق الحالة.'] },
      { title: 'الخدمات المخصصة', body: ['تُراجع طلبات الاسترداد للخدمات المخصصة وفق مراحل العمل المنجزة والتكاليف التي تم الالتزام بها والمخرجات التي تم تسليمها.', 'لا يعني إيقاف المشروع تلقائياً استرداد كامل المبلغ؛ ويُحدد أي مبلغ مستحق بعد مراجعة الاتفاق ونطاق العمل المنفذ.'] },
      { title: 'الاستضافة والاشتراكات', body: ['تخضع طلبات استرداد رسوم الاستضافة والاشتراكات لفترة الخدمة المستخدمة وشروط الباقة وسياسة مزود البنية التحتية عند انطباقها.', 'تُوضح أي شروط خاصة أو استثناءات في صفحة الباقة أو الاتفاق قبل الشراء.'] },
      { title: 'المبالغ ووسيلة الإرجاع', body: ['عند الموافقة على الاسترداد، يُعاد المبلغ عبر وسيلة الدفع الأصلية متى كان ذلك متاحاً، أو عبر وسيلة بديلة يتم الاتفاق عليها.', 'تعتمد مدة ظهور المبلغ على مزود الدفع والبنك. ولا يُعلن عن مدة ثابتة قبل اعتمادها مع مزود الدفع.'] },
    ],
    en: [
      { title: 'Requesting a refund', body: ['Contact WEBORA through WhatsApp with your order number, reason for the request, and any supporting documents.', 'Each request is reviewed according to the product or service type, delivery status, offer terms, and applicable law.'] },
      { title: 'Digital products', body: ['Digital products whose files have been delivered or made available for download may be non-refundable after delivery, except where the product is defective, materially differs from its description, or applicable law requires otherwise.', 'If access to files is prevented by a service-side issue, the issue will be investigated and an appropriate remedy considered.'] },
      { title: 'Custom services', body: ['Refund requests for custom services are assessed against completed milestones, committed costs, and deliverables already supplied.', 'Project cancellation does not automatically create an entitlement to a full refund; any amount due is determined after reviewing the agreement and completed work.'] },
      { title: 'Hosting and subscriptions', body: ['Refund requests for hosting and subscription fees are assessed against the service period used, plan terms, and infrastructure provider policy where applicable.', 'Any special conditions or exclusions should be stated on the plan page or in the agreement before purchase.'] },
      { title: 'Refund method and timing', body: ['Approved refunds are returned to the original payment method where available, or to another method agreed with the customer.', 'The time for funds to appear depends on the payment provider and bank. No fixed processing period is promised until confirmed with the provider.'] },
    ],
  },
}

const pageTitles: Record<string, [string, string]> = {
  about: ['من نحن', 'About WEBORA'],
  contact: ['اتصل بنا', 'Contact us'],
  faq: ['الأسئلة الشائعة', 'Frequently asked questions'],
  blog: ['المقالات والأخبار', 'Insights & news'],
  privacy: ['سياسة الخصوصية', 'Privacy policy'],
  terms: ['الشروط والأحكام', 'Terms & conditions'],
  licenses: ['التراخيص وحقوق الاستخدام', 'Licences & usage rights'],
  refunds: ['سياسة الاسترداد', 'Refund policy'],
  notFound: ['الصفحة غير موجودة', 'Page not found'],
}

const faqs: Array<[string, string, string, string]> = [
  ['كيف أشتري قالباً؟','How do I purchase a template?','اختر القالب، راجع تفاصيله، أضفه إلى السلة، ثم أكمل بيانات الطلب وانتقل إلى صفحة الدفع.','Choose a template, review its details, add it to your cart, complete your order details, and continue to checkout.'],
  ['هل يمكن تخصيص القوالب؟','Can templates be customized?','نعم، يمكن تخصيص القالب ضمن نطاق الترخيص ووصف المنتج. ويمكنك طلب تعديلات إضافية عبر خدمات التطوير.','Yes. Templates can be customized within the product description and licence. Additional changes can be requested through our development services.'],
  ['ما الذي يحدث بعد الدفع؟','What happens after payment?','يتم تأكيد حالة الطلب بعد استلام إشعار موثوق من مزود الدفع، ثم تُتاح تفاصيل الطلب والملفات أو خطوات التنفيذ وفق نوع المنتج.','The order is confirmed after a verified payment-provider notification. Order details, files, or next steps are then made available according to the product type.'],
  ['كيف أطلب خدمة مخصصة؟','How do I request a custom service?','انتقل إلى صفحة الخدمات، اختر نوع الخدمة، واملأ نموذج طلب عرض السعر مع تفاصيل المشروع.','Visit Services, choose a service, and submit the quote form with your project details.'],
  ['هل توجد باقات استضافة؟','Do you offer hosting plans?','تتوفر باقات استضافة بمستويات مختلفة. راجع صفحة الاستضافة لمعرفة المزايا والأسعار الحالية.','Hosting plans are offered at different levels. See the Hosting page for current features and prices.'],
  ['كيف أتواصل مع الدعم؟','How can I contact support?','يمكنك التواصل عبر واتساب أو من خلال قسم الدعم في حساب العميل.','Contact us through WhatsApp or the Support section in your customer account.'],
  ['هل يمكن استرداد قيمة الطلب؟','Can I request a refund?','تختلف الشروط حسب نوع المنتج أو الخدمة وحالة التسليم. راجع سياسة الاسترداد قبل الشراء.','Conditions depend on the product or service type and delivery status. Review the Refund Policy before purchasing.'],
]

export function ContentPage() {
  const { page, t, navigate, ar, storeSettings } = useStorefront()
  const [cmsPage, setCmsPage] = useState<{title?:string;titleEn?:string;content?:string;contentEn?:string} | null>(null)
  const [articles, setArticles] = useState<{id:string;title:string;titleEn?:string;excerpt?:string;excerptEn?:string;content?:string;contentEn?:string}[]>([])
  useEffect(() => {
    let active = true
    setCmsPage(null)
    if (!getApiBaseUrl()) return
    if (page === 'blog') {
      void api.get<{data:typeof articles}>('/api/v1/content/articles').then(r => { if (active) setArticles(Array.isArray(r.data.data) ? r.data.data : []) }).catch(() => { if (active) setArticles([]) })
    } else if (['about','faq','privacy','terms','licenses','refunds'].includes(page)) {
      void api.get<{data:{title?:string;titleEn?:string;content?:string;contentEn?:string}}>('/api/v1/content/pages/' + page).then(r => { if (active) setCmsPage(r.data.data ?? null) }).catch(() => { if (active) setCmsPage(null) })
    }
    return () => { active = false }
  }, [page])
  const [contact, setContact] = useState({ name: '', email: '', subject: '', message: '' })
  const [contactStatus, setContactStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [contactError, setContactError] = useState('')

  if (page === 'home' || page === 'templates' || page === 'services' || page === 'hosting' || page === 'account' || page === 'cart' || page === 'checkout') return null

  const title = pageTitles[page]
  const submitContact = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setContactStatus('loading')
    setContactError('')
    try {
      await api.post(apiPaths.contactMessages, contact)
      setContactStatus('success')
      setContact({ name: '', email: '', subject: '', message: '' })
    } catch {
      setContactStatus('error')
      setContactError(t('تعذر إرسال رسالتك حالياً. حاول مرة أخرى أو تواصل عبر واتساب.','Your message could not be sent right now. Please try again or contact us on WhatsApp.'))
    }
  }

  return (
    <section className="page-section narrow-page content-page">
      <div className="page-heading">
        <div className="eyebrow"><span />{t('ويبورا','WEBORA')}</div>
        <h1>{cmsPage ? ((ar ? cmsPage.title : cmsPage.titleEn || cmsPage.title) || t(title[0], title[1])) : t(title[0], title[1])}</h1>
        <p>{page === 'notFound' ? t('عذراً، لم نتمكن من العثور على الصفحة التي تبحث عنها. قد يكون الرابط غير صحيح أو أن الصفحة نُقلت.','Sorry, we could not find the page you requested. The link may be incorrect or the page may have moved.') : page === 'about' ? t('نبني تجارب رقمية عملية تساعد الأفراد والمنشآت على تقديم أعمالهم وخدماتهم بثقة.','We build practical digital experiences that help people and businesses present their work and services with confidence.') : page === 'contact' ? t('يسعدنا استقبال استفساراتك ومناقشة مشروعك والإجابة عن أسئلتك.','Contact us with questions, project ideas, or requests for assistance.') : page === 'faq' ? t('إجابات واضحة حول القوالب والخدمات والطلبات والاستضافة.','Clear answers about templates, services, orders, and hosting.') : page === 'blog' ? t('مقالات وإرشادات حول بناء الحضور الرقمي وتطوير الأعمال.','Articles and practical guidance on digital presence and business development.') : t('يرجى قراءة التفاصيل التالية قبل استخدام خدمات ويبورا أو طلب منتجاتها.','Please review the following information before using WEBORA services or ordering products.')}</p>
      </div>

      {cmsPage && <article className="static-content-panel cms-page-content"><div>{((ar ? cmsPage.content : cmsPage.contentEn || cmsPage.content) || '').split(/\n{2,}/).filter(Boolean).map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div></article>}

      {page === 'notFound' && <div className="empty-state content-empty-state"><span className="account-empty-icon">404</span><h2>{t('هذه الصفحة غير متاحة','This page is unavailable')}</h2><p>{t('يمكنك العودة إلى الصفحة الرئيسية أو استكشاف القوالب والخدمات.','Return to the homepage or explore templates and services.')}</p><div className="not-found-actions"><button className="button button-dark" onClick={() => navigate('home')}>{t('العودة للرئيسية','Back to home')}</button><button className="button button-light" onClick={() => navigate('templates')}>{t('تصفح القوالب','Browse templates')}</button></div></div>}

      {page === 'about' && !cmsPage && <div className="content-stack">
        <article className="static-content-panel"><span className="product-category">WEBORA / OUR PURPOSE</span><h2>{t('من الفكرة إلى تجربة رقمية متكاملة','From an idea to a complete digital experience')}</h2><p>{t('تجمع ويبورا بين القوالب الرقمية الجاهزة وخدمات التطوير المخصصة والاستضافة في مكان واحد. نركز على وضوح التجربة وسهولة الاستخدام وبناء حلول قابلة للتوسع وفق احتياج المشروع.','WEBORA brings ready-made digital templates, custom development, and hosting together. We focus on clear experiences, usability, and solutions that can grow with each project.')}</p></article>
        <div className="content-feature-grid">
          <article className="content-feature"><span>01</span><h3>{t('تصميم عملي','Practical design')}</h3><p>{t('واجهات مرتبة ومتجاوبة تساعد الزائر على الوصول إلى ما يحتاجه.','Organized, responsive interfaces that help visitors find what they need.')}</p></article>
          <article className="content-feature"><span>02</span><h3>{t('تطوير مرن','Flexible development')}</h3><p>{t('حلول مخصصة قابلة للتطوير والتكامل مع الأنظمة المناسبة.','Custom solutions designed to evolve and integrate with the right systems.')}</p></article>
          <article className="content-feature"><span>03</span><h3>{t('دعم مستمر','Ongoing support')}</h3><p>{t('مساحة للتواصل والمتابعة وتطوير الخدمات مع نمو المشروع.','A channel for communication, follow-up, and service improvements as projects grow.')}</p></article>
        </div>
        <div className="content-cta"><div><h2>{t('هل لديك مشروع في ذهنك؟','Have a project in mind?')}</h2><p>{t('شاركنا فكرتك وسنساعدك في تحديد نقطة البداية.','Tell us about it and we will help you define a starting point.')}</p></div><button className="button button-dark" onClick={() => navigate('services')}>{t('استكشف خدماتنا','Explore services')} ↗</button></div>
      </div>}

      {page === 'contact' && <div className="contact-layout">
        <div className="static-content-panel contact-details"><h2>{t('قنوات التواصل','Contact channels')}</h2><p>{t('للاستفسارات العامة وطلبات المشاريع والدعم، تواصل مع فريق ويبورا.','For general inquiries, project requests, and support, contact the WEBORA team.')}</p><a className="button button-dark" href={'https://wa.me/' + storeSettings.whatsapp.replace(/[^0-9]/g, '')} target="_blank" rel="noreferrer">WhatsApp ↗</a>{storeSettings.supportEmail && <div className="contact-detail-row"><span>{t('البريد الإلكتروني','Email')}</span><a href={'mailto:' + storeSettings.supportEmail}>{storeSettings.supportEmail}</a></div>}<div className="contact-detail-row"><span>{t('الخدمات','Services')}</span><button className="text-link" onClick={() => navigate('services')}>{t('طلب عرض سعر','Request a quote')} ↗</button></div><div className="contact-detail-row"><span>{t('الاستضافة','Hosting')}</span><button className="text-link" onClick={() => navigate('hosting')}>{t('عرض الباقات','View plans')} ↗</button></div></div>
        {contactStatus === 'success' ? <div className="success-panel" role="status"><span className="account-empty-icon">✓</span><h2>{t('تم استلام رسالتك','Your message has been received')}</h2><p>{t('شكراً لتواصلك مع ويبورا.','Thank you for contacting WEBORA.')}</p><button className="button button-light" onClick={() => setContactStatus('idle')}>{t('إرسال رسالة أخرى','Send another message')}</button></div> : <form className="quote-form contact-form" onSubmit={submitContact}><h2>{t('أرسل لنا رسالة','Send us a message')}</h2><label>{t('الاسم','Name')}<input required minLength={2} value={contact.name} onChange={event => setContact(current => ({...current,name:event.target.value}))} /></label><label>{t('البريد الإلكتروني','Email')}<input type="email" required value={contact.email} onChange={event => setContact(current => ({...current,email:event.target.value}))} /></label><label className="wide-field">{t('الموضوع','Subject')}<input required value={contact.subject} onChange={event => setContact(current => ({...current,subject:event.target.value}))} /></label><label className="wide-field">{t('رسالتك','Your message')}<textarea rows={5} required minLength={10} value={contact.message} onChange={event => setContact(current => ({...current,message:event.target.value}))} /></label>{contactStatus === 'error' && <p className="form-feedback form-feedback-error wide-field" role="alert">{contactError}</p>}<button className="button button-dark wide-field" disabled={contactStatus === 'loading'}>{contactStatus === 'loading' ? t('جارٍ الإرسال…','Sending…') : t('إرسال الرسالة','Send message')} ↗</button></form>}
      </div>}

      {page === 'faq' && !cmsPage && <div className="static-content-panel faq-list">{faqs.map((faq, index) => <details className="static-faq-item" key={faq[0]} open={index === 0}><summary>{t(faq[0],faq[1])}</summary><p>{t(faq[2],faq[3])}</p></details>)}</div>}

      {page === 'blog' && articles.length > 0 ? <div className="blog-grid">{articles.map(article => <article className="blog-card" key={article.id}><span className="product-category">WEBORA</span><h2>{ar ? article.title : article.titleEn || article.title}</h2><p>{(ar ? article.excerpt : article.excerptEn || article.excerpt) || ''}</p>{(ar ? article.content : article.contentEn || article.content) && <details><summary>{t('اقرأ المقال','Read article')}</summary><p>{ar ? article.content : article.contentEn || article.content}</p></details>}</article>)}</div> : page === 'blog' && <div className="blog-grid">
        <article className="blog-card"><span className="product-category">{t('دليل الأعمال','BUSINESS GUIDE')}</span><h2>{t('كيف تختار الموقع المناسب لنشاطك التجاري؟','How to choose the right website for your business')}</h2><p>{t('ابدأ بتحديد هدف الموقع والجمهور والوظائف الأساسية، ثم اختر بنية واضحة وتجربة استخدام تناسب عملاءك.','Start with your website goal, audience, and essential features, then choose a clear structure and user experience for your customers.')}</p><button className="text-link" onClick={() => navigate('services')}>{t('اطلب استشارة لمشروعك','Discuss your project')} ↗</button></article>
        <article className="blog-card"><span className="product-category">{t('القوالب الرقمية','DIGITAL TEMPLATES')}</span><h2>{t('القالب الجاهز أم التطوير المخصص؟','Ready-made template or custom development?')}</h2><p>{t('القالب نقطة انطلاق سريعة عندما تكون احتياجاتك واضحة، أما التطوير المخصص فيناسب المتطلبات الفريدة والتكاملات وسير العمل الخاص.','A template is a fast starting point when your needs are clear. Custom development is better for unique requirements, integrations, and specialized workflows.')}</p><button className="text-link" onClick={() => navigate('templates')}>{t('استكشف القوالب','Explore templates')} ↗</button></article>
        <article className="blog-card"><span className="product-category">{t('الاستضافة والأمان','HOSTING & SECURITY')}</span><h2>{t('أساسيات تجهيز موقعك للإطلاق','Preparing your website for launch')}</h2><p>{t('راجع سرعة الصفحات، توافق الهاتف، شهادة HTTPS، النسخ الاحتياطية، ونماذج التواصل قبل إطلاق موقعك للجمهور.','Review page speed, mobile usability, HTTPS, backups, and contact forms before launching your website.')}</p><button className="text-link" onClick={() => navigate('hosting')}>{t('تعرف على باقات الاستضافة','View hosting plans')} ↗</button></article>
      </div>}

      {(page === 'privacy' || page === 'terms' || page === 'licenses' || page === 'refunds') && !cmsPage && <div className="legal-document">
        <div className="legal-meta"><span>{t('آخر مراجعة: 2 ديسمبر 2026','Last reviewed: December 2, 2026')}</span><span>{t('ويبورا','WEBORA')}</span></div>
        {legalCopy[page].ar.map((section, index) => <section className="legal-section" key={section.title}><h2>{t(section.title, legalCopy[page].en[index].title)}</h2>{section.body.map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{t(paragraph, legalCopy[page].en[index].body[paragraphIndex])}</p>)}</section>)}
        <div className="legal-contact-note"><strong>{t('للاستفسارات حول هذه السياسة','Questions about this policy')}</strong><p>{t('يمكنك التواصل مع ويبورا عبر قناة واتساب الموضحة في الموقع.','You can contact WEBORA through the WhatsApp channel shown on this website.')}</p><a href={'https://wa.me/' + storeSettings.whatsapp.replace(/[^0-9]/g, '')}>WhatsApp ↗</a></div>
      </div>}
    </section>
  )
}
