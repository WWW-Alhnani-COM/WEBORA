import { useStorefront } from '../state/StorefrontContext'

export function ContentPage() {
  const { page,ar,t } = useStorefront()
  return (
    page !== 'home' && page !== 'templates' && page !== 'services' && page !== 'hosting' && page !== 'account' && page !== 'cart' && page !== 'checkout' && <section className="page-section narrow-page">
      <div className="page-heading"><div className="eyebrow"><span />{t('ويبورا','WEBORA')}</div>
        <h1>{({
          about: t('من نحن','About WEBORA'),
          contact: t('اتصل بنا','Contact us'),
          faq: t('الأسئلة الشائعة','Frequently asked questions'),
          blog: t('المقالات والأخبار','Insights & news'),
          privacy: t('سياسة الخصوصية','Privacy policy'),
          terms: t('الشروط والأحكام','Terms & conditions'),
          licenses: t('التراخيص','Licenses'),
          refunds: t('سياسة الاسترداد','Refund policy'),
        } as Record<string, string>)[page]}</h1>
        <p>{({
          about: t('ويبورا تجمع القوالب الرقمية الجاهزة وخدمات التطوير المخصصة وحلول الاستضافة في تجربة واحدة.','WEBORA brings ready-made digital templates, custom development, and hosting together in one experience.'),
          contact: t('للاستفسارات وطلبات المشاريع، تواصل مع فريق ويبورا.','For inquiries and project requests, contact the WEBORA team.'),
          faq: t('إجابات أولية عن القوالب والخدمات والاستضافة والطلبات.','Quick answers about templates, services, hosting, and orders.'),
          blog: t('ستظهر المقالات والأخبار هنا بعد تفعيل إدارة المحتوى.','Articles and updates will appear here once content management is connected.'),
          privacy: t('سيتم نشر سياسة الخصوصية النهائية قبل تفعيل جمع البيانات والحسابات.','The final privacy policy will be published before customer data collection and accounts are enabled.'),
          terms: t('سيتم اعتماد الشروط النهائية قبل إطلاق عمليات الشراء والخدمات.','Final terms will be approved before purchases and services go live.'),
          licenses: t('توضح هذه الصفحة حقوق استخدام القوالب والمنتجات الرقمية بعد الشراء.','This page will explain usage rights for templates and digital products after purchase.'),
          refunds: t('سيتم توضيح شروط الاسترداد والاستثناءات لكل نوع من المنتجات والخدمات قبل الإطلاق.','Refund conditions and exceptions for each product and service type will be defined before launch.'),
        } as Record<string, string>)[page]}</p>
      </div>
      {page === 'contact' ? <div className="static-content-panel"><h2>{t('تواصل معنا','Get in touch')}</h2><p>{t('واتساب خدمة العملاء','Customer support on WhatsApp')}</p><a className="button button-dark" href="https://wa.me/966503104101" target="_blank" rel="noreferrer">WhatsApp ↗</a></div>
      : page === 'faq' ? <div className="static-content-panel">{[
        [t('هل القوالب قابلة للتخصيص؟','Can templates be customized?'),t('نعم، القوالب مصممة لتكون نقطة انطلاق قابلة للتعديل وفق وصف كل منتج.','Yes. Templates are intended as customizable starting points, as described on each product.')],
        [t('هل الدفع الإلكتروني متاح؟','Is online payment available?'),t('لا، الدفع غير مفعّل في النسخة الحالية، ولن يتم تحصيل أي مبلغ.','No. Online payment is not enabled in this version and no payment will be collected.')],
        [t('هل يتم تفعيل الاستضافة فوراً؟','Is hosting activated immediately?'),t('لا، اختيار الباقة في هذه النسخة معاينة فقط ولا ينشئ اشتراكاً فعلياً.','No. Selecting a plan in this version is a preview and does not create a live subscription.')],
      ].map(([question,answer]) => <article className="static-faq-item" key={question}><h2>{question}</h2><p>{answer}</p></article>)}</div>
      : page === 'blog' ? <div className="empty-state"><h2>{t('لا توجد مقالات منشورة بعد','No articles published yet')}</h2><p>{t('سيتم ربط هذه الصفحة بنظام إدارة المحتوى لاحقاً.','This page will be connected to the content management system later.')}</p></div>
      : <div className="static-content-panel"><p>{t('هذه صفحة هيكلية ضمن الواجهة الأمامية. يجب مراجعة النص القانوني واعتماده قبل الإطلاق الفعلي.','This is a frontend placeholder. Legal copy must be reviewed and approved before production launch.')}</p></div>}
    </section>}
  )
  )
}
