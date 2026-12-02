import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { pathForPage, resolvePage, resolveTemplateId, templatePathForId, type PageRoute } from './config/routes'
import { readStoredValue, writeStoredValue } from './lib/storage'

type Language = 'ar' | 'en'
type Page = PageRoute
type Template = { id: string; name: string; category: string; categoryEn: string; description: string; descriptionEn: string; price: number; badge?: string; stack: string }
type CartLine = { id: string; name: string; price: number; qty: number; kind: 'template' | 'hosting' }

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
const categories = ['الكل', ...Array.from(new Set(templates.map(item => item.category)))]
const services = [
  { id: 'web', title: 'تصميم وتطوير المواقع', en: 'Website design & development', desc: 'مواقع تعريفية وتجارية سريعة ومتجاوبة بهوية تناسب نشاطك.', enDesc: 'Responsive business and commercial websites tailored to your brand.', price: 'يبدأ من 500 ر.س' },
  { id: 'ecommerce', title: 'تطوير المتاجر الإلكترونية', en: 'E-commerce development', desc: 'متجر متكامل بتجربة شراء واضحة وإدارة سهلة للمنتجات والطلبات.', enDesc: 'A complete store with a clear buying journey and easy product management.', price: 'يبدأ من 1,000 ر.س' },
  { id: 'systems', title: 'الأنظمة ولوحات التحكم', en: 'Business systems & dashboards', desc: 'أنظمة مخصصة وسير عمل ولوحات متابعة حسب احتياج مشروعك.', enDesc: 'Custom systems, workflows, and dashboards built around your operations.', price: 'يبدأ من 1,500 ر.س' },
  { id: 'mobile', title: 'تطبيقات الجوال', en: 'Mobile applications', desc: 'تطبيقات Android وiOS وتجارب مترابطة مع خدماتك الرقمية.', enDesc: 'Android and iOS apps connected to your digital services.', price: 'يبدأ من 2,000 ر.س' },
  { id: 'automation', title: 'الأتمتة والذكاء الاصطناعي', en: 'AI & business automation', desc: 'أتمتة إجراءات العمل وربط الأدوات وبناء مساعدين ذكيين.', enDesc: 'Automate workflows, connect tools, and build practical AI assistants.', price: 'يبدأ من 1,000 ر.س' },
  { id: 'whatsapp', title: 'مساعد واتساب الذكي', en: 'WhatsApp AI assistant', desc: 'مساعد محادثة للردود الأولية واستقبال الطلبات وتنظيم الاستفسارات.', enDesc: 'A conversational assistant for first-line replies, requests, and inquiries.', price: 'يبدأ من 1,000 ر.س' },
]
const hostingPlans = [
  { id: 'starter', name: 'البداية', en: 'Starter', price: 29, annualPrice: 290, period: 'شهرياً', enPeriod: 'monthly', features: ['موقع واحد', 'شهادة SSL', 'نسخ احتياطي أساسي'], enFeatures: ['1 website', 'SSL certificate', 'Basic backups'] },
  { id: 'business', name: 'الأعمال', en: 'Business', price: 59, annualPrice: 590, period: 'شهرياً', enPeriod: 'monthly', features: ['حتى 5 مواقع', 'شهادة SSL', 'نسخ احتياطي يومي', 'دعم أسرع'], enFeatures: ['Up to 5 websites', 'SSL certificate', 'Daily backups', 'Priority support'], featured: true },
  { id: 'pro', name: 'الاحترافية', en: 'Professional', price: 119, annualPrice: 1190, period: 'شهرياً', enPeriod: 'monthly', features: ['حتى 15 موقعاً', 'موارد أعلى', 'نسخ احتياطي يومي', 'دعم مميز'], enFeatures: ['Up to 15 websites', 'More resources', 'Daily backups', 'Priority support'] },
]

function App() {
  const [language, setLanguage] = useState<Language>('ar')
  const [page, setPage] = useState<Page>(() => resolvePage(window.location.pathname))
  const [category, setCategory] = useState('الكل')
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(() => { const id = resolveTemplateId(window.location.pathname); return templates.find(item => item.id === id) ?? null })
  const [cart, setCart] = useState<CartLine[]>(() => readStoredValue<CartLine[]>('webora.cart', []))
  const [notice, setNotice] = useState('')
  const [quoteSent, setQuoteSent] = useState(false)
  const [accountEmail, setAccountEmail] = useState('')
  const [signedIn, setSignedIn] = useState(false)
  const [orderPlaced, setOrderPlaced] = useState(false)
  const [search, setSearch] = useState('')
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly')
  const [domainName, setDomainName] = useState('')
  const [domainMessage, setDomainMessage] = useState('')
  const [couponCode, setCouponCode] = useState('')
  const [couponApplied, setCouponApplied] = useState(false)
  const [accountTab, setAccountTab] = useState<'overview' | 'orders' | 'downloads' | 'subscriptions' | 'support'>('overview')
  const ar = language === 'ar'
  useEffect(() => { writeStoredValue('webora.cart', cart) }, [cart])
  useEffect(() => {
    const handlePopState = () => { const pathname = window.location.pathname; const templateId = resolveTemplateId(pathname); setPage(resolvePage(pathname)); setSelectedTemplate(templates.find(item => item.id === templateId) ?? null); setNotice('') }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])
  const money = (amount: number) => new Intl.NumberFormat(ar ? 'ar-SA' : 'en-US', { style: 'currency', currency: 'SAR', maximumFractionDigits: 0 }).format(amount)
  const t = (arabic: string, english: string) => ar ? arabic : english
  const count = cart.reduce((sum, item) => sum + item.qty, 0)
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0)
  const discount = couponApplied ? Math.round(subtotal * 0.1) : 0
  const total = Math.max(0, subtotal - discount)
  const checkDomain = () => {
    const candidate = domainName.trim().toLowerCase()
    if (!/^(?!-)[a-z0-9-]{2,63}(?<!-)\.(com|net|org|sa|store|site|co)$/.test(candidate)) {
      setDomainMessage(t('أدخل نطاقاً صحيحاً مثل example.com. هذا فحص للصيغة فقط.','Enter a valid domain such as example.com. This checks format only.'))
      return
    }
    setDomainMessage(t('صيغة النطاق صحيحة. التوفر والتسجيل يحتاجان إلى تحقق يدوي.','Domain format looks valid. Availability and registration require a manual check.'))
  }
  const visibleTemplates = useMemo(() => templates.filter(item => (category === 'الكل' || item.category === category) && (item.name.toLowerCase().includes(search.toLowerCase()) || item.description.toLowerCase().includes(search.toLowerCase()) || item.categoryEn.toLowerCase().includes(search.toLowerCase()))), [category, search])

  const navigate = (next: Page) => { window.history.pushState({}, '', pathForPage(next)); setPage(next); setSelectedTemplate(null); setNotice(''); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const addToCart = (line: CartLine) => {
    setCart(current => current.some(item => item.id === line.id) ? current.map(item => item.id === line.id ? { ...item, qty: item.qty + 1 } : item) : [...current, line])
    setNotice(t('تمت إضافة المنتج إلى السلة.', 'Item added to cart.'))
  }
  const changeQty = (id: string, delta: number) => setCart(current => current.map(item => item.id === id ? { ...item, qty: item.qty + delta } : item).filter(item => item.qty > 0))
  const submitQuote = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setQuoteSent(true) }
  const submitCheckout = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setOrderPlaced(true); setNotice(t('تم إنشاء طلب تجريبي. لم يتم تحصيل أي مبلغ.', 'A demo order was created. No payment was collected.')) }
  const header = (
    <>
      <div className="announcement"><span className="announcement-dot" />{t('حلول رقمية تصنع حضورك القادم', 'Digital solutions for what comes next')}</div>
      <header className="site-header commerce-header">
        <button className="brand brand-button" onClick={() => navigate('home')} aria-label="WEBORA home"><span className="brand-mark">W</span><span>WEBORA<span className="brand-period">.</span></span></button>
        <nav className="main-nav" aria-label="Main navigation">
          <button onClick={() => navigate('templates')}>{t('القوالب','Templates')}</button>
          <button onClick={() => navigate('services')}>{t('الخدمات','Services')}</button>
          <button onClick={() => navigate('hosting')}>{t('الاستضافة','Hosting')}</button>
        </nav>
        <div className="header-actions">
          <button className="language-switch" onClick={() => setLanguage(ar ? 'en' : 'ar')}>{ar ? 'EN' : 'عربي'} ↗</button>
          <button className="header-icon-button" onClick={() => navigate('account')} aria-label={t('حسابي','My account')}>♙</button>
          <button className="cart-link" onClick={() => navigate('cart')}>{t('السلة','Cart')} <span>{count}</span></button>
        </div>
      </header>
    </>
  )

  const footer = <footer className="site-footer commerce-footer">
    <button className="brand brand-button" onClick={() => navigate('home')}><span className="brand-mark">W</span><span>WEBORA<span className="brand-period">.</span></span></button>
    <p>{t('حلول رقمية تُصمم لتناسب طموحك.','Digital solutions designed around your ambition.')}</p>
    <nav className="footer-nav" aria-label={t('روابط المتجر','Store links')}>
      {(['about','contact','faq','blog','privacy','terms','licenses','refunds'] as const).map(route => <button key={route} onClick={() => navigate(route)}>{({
        about:t('من نحن','About'),contact:t('اتصل بنا','Contact'),faq:t('الأسئلة الشائعة','FAQ'),blog:t('المدونة','Blog'),privacy:t('الخصوصية','Privacy'),terms:t('الشروط','Terms'),licenses:t('التراخيص','Licenses'),refunds:t('الاسترداد','Refunds')
      })[route]}</button>)}
    </nav>
    <a href="https://wa.me/966503104101" target="_blank" rel="noreferrer">WhatsApp ↗</a>
    <span>© {new Date().getFullYear()} WEBORA</span>
  </footer>

  const templateCard = (item: Template) => <article className="product-card" key={item.id}>
    <button className="product-preview" onClick={() => { window.history.pushState({}, '', templatePathForId(item.id)); setPage('templates'); setSelectedTemplate(item); window.scrollTo({ top: 0, behavior: 'smooth' }) }} aria-label={t('عرض تفاصيل القالب','View template details')}>
      <span className="preview-window"><i /><i /><i /></span><span className="preview-layout"><b>{item.id === 'dashboard' ? '01 / DATA' : item.id === 'realestate' ? 'PROPERTY' : 'WEBORA'}</b><strong>{ar ? item.name : item.categoryEn}</strong><small>{item.stack}</small><em>↗</em></span>
      {item.badge && <span className="product-badge">{ar ? item.badge : item.id === 'dashboard' ? 'NEW' : 'POPULAR'}</span>}
    </button>
    <div className="product-info"><div><span className="product-category">{ar ? item.category : item.categoryEn}</span><h3>{ar ? item.name : item.categoryEn}</h3><p>{ar ? item.description : item.descriptionEn}</p></div><div className="product-buy"><strong>{money(item.price)}</strong><button className="small-dark-button" onClick={() => addToCart({ id: item.id, name: ar ? item.name : item.categoryEn, price: item.price, qty: 1, kind: 'template' })}>{t('أضف للسلة','Add to cart')}</button></div></div>
  </article>

  return <main className={ar ? 'app arabic commerce-app' : 'app english commerce-app'} dir={ar ? 'rtl' : 'ltr'} lang={language}>
    {header}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}

    {page === 'home' && <>
      <section className="hero commerce-hero" id="home">
        <div className="hero-copy"><div className="eyebrow"><span />{t('مساحتك الرقمية تبدأ من هنا','Your digital space starts here')}</div>
          <h1>{t('كل ما يحتاجه مشروعك،','Everything your business needs,')}<br /><span>{t('في عالم رقمي واحد.','in one digital world.')}</span></h1>
          <p className="hero-description">{t('قوالب مواقع احترافية، تطوير مخصص، واستضافة موثوقة. أدوات رقمية تساعد أفكارك على النمو بثقة.','Professional website templates, custom development, and dependable hosting for your growing business.')}</p>
          <div className="hero-actions"><button className="button button-dark" onClick={() => navigate('templates')}>{t('استكشف القوالب','Explore templates')} ↗</button><button className="button button-light" onClick={() => navigate('services')}>{t('اطلب خدمة مخصصة','Request a service')}</button></div>
          <div className="hero-note"><span className="note-line" />{t('تصميم متقن. تجربة أبسط. نتائج أوضح.','Thoughtful design. Simpler experiences. Clearer results.')}</div>
        </div>
        <div className="hero-art" aria-label="WEBORA digital architecture visual"><img className="hero-art-image" src="/images/hero/webora-hero.webp" alt="" aria-hidden="true" /><div className="hero-art-overlay" aria-hidden="true"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-core"><span>W</span><i>WEBORA</i></div><div className="art-label label-top">DIGITAL / 01</div><div className="art-label label-bottom">DESIGN · BUILD · GROW</div><div className="art-cross cross-one">+</div><div className="art-cross cross-two">+</div></div></div>
      </section>
      <section className="section-wrap home-catalog"><div className="section-heading"><div><div className="eyebrow"><span />{t('قوالب مختارة','CURATED TEMPLATES')}</div><h2>{t('ابدأ مشروعك من أساس جاهز','A head start for your next project')}</h2></div><button className="text-link" onClick={() => navigate('templates')}>{t('عرض جميع القوالب','Browse all templates')} ↗</button></div><div className="product-grid">{templates.slice(0,3).map(templateCard)}</div></section>
      <section className="section-wrap home-services"><div className="section-heading"><div><div className="eyebrow"><span />{t('خدماتنا','OUR SERVICES')}</div><h2>{t('من الفكرة إلى الإطلاق','From idea to launch')}</h2></div><button className="text-link" onClick={() => navigate('services')}>{t('كل الخدمات','All services')} ↗</button></div><div className="service-grid">{services.slice(0,3).map(service => <article className="service-card" key={service.id}><span className="service-number">0{services.indexOf(service)+1}</span><h3>{ar ? service.title : service.en}</h3><p>{ar ? service.desc : service.enDesc}</p><button onClick={() => navigate('services')}>{t('اطلب الخدمة','Request service')} ↗</button></article>)}</div></section>
      <section className="section-wrap category-discovery"><div className="section-heading"><div><div className="eyebrow"><span />{t('تصفح حسب المجال','BROWSE BY INDUSTRY')}</div><h2>{t('قوالب لمجالات متنوعة','Templates for different industries')}</h2></div><button className="text-link" onClick={() => navigate('templates')}>{t('كل التصنيفات','All categories')} ↗</button></div><div className="category-discovery-grid">{categories.filter(item => item !== 'الكل').slice(0,6).map((item,index) => <button key={item} onClick={() => { setCategory(item); navigate('templates') }}><span>0{index+1}</span><strong>{ar ? item : templates.find(template => template.category === item)?.categoryEn}</strong><i>↗</i></button>)}</div></section>
      <section className="home-hosting"><div><div className="eyebrow"><span />{t('استضافة تناسب نموك','HOSTING THAT SCALES')}</div><h2>{t('بنية موثوقة لحضورك الرقمي.','Reliable infrastructure for your online presence.')}</h2><p>{t('اختر باقة استضافة واضحة، وابدأ بتجهيز موقعك.','Choose a straightforward hosting plan and get your website ready.')}</p><button className="button button-white" onClick={() => navigate('hosting')}>{t('استكشف الباقات','Explore plans')} ↗</button></div><div className="hosting-orbit">W.</div></section>
    </>}

    {page === 'templates' && <section className="page-section"><div className="page-heading"><div className="eyebrow"><span />{t('المكتبة الرقمية','DIGITAL LIBRARY')}</div><h1>{t('قوالب جاهزة لمشاريعك','Ready-made templates')}</h1><p>{t('اختر نقطة انطلاق مناسبة، وخصصها لتناسب علامتك التجارية.','Choose a starting point and customize it for your brand.')}</p></div>
      <div className="catalog-toolbar"><div className="category-chips">{categories.map(item => <button className={category === item ? 'active' : ''} key={item} onClick={() => setCategory(item)}>{ar ? item : item === 'الكل' ? 'All' : templates.find(tpl => tpl.category === item)?.categoryEn}</button>)}</div><input value={search} onChange={event => setSearch(event.target.value)} placeholder={t('ابحث عن قالب...','Search templates...')} aria-label={t('بحث القوالب','Search templates')} /></div>
      {selectedTemplate ? <div className="template-detail"><button className="back-link" onClick={() => { window.history.pushState({}, '', pathForPage('templates')); setSelectedTemplate(null) }}>← {t('العودة للقوالب','Back to templates')}</button><div className="detail-preview"><span>WEBORA / {selectedTemplate.id.toUpperCase()}</span><strong>{ar ? selectedTemplate.name : selectedTemplate.categoryEn}</strong><small>{selectedTemplate.stack}</small></div><div className="detail-copy"><span className="product-category">{ar ? selectedTemplate.category : selectedTemplate.categoryEn}</span><h2>{ar ? selectedTemplate.name : selectedTemplate.categoryEn}</h2><p>{ar ? selectedTemplate.description : selectedTemplate.descriptionEn}</p><ul><li>{t('ملفات المصدر ضمن المنتج بعد إتمام الشراء','Source files included after purchase')}</li><li>{t('تصميم متجاوب وقابل للتخصيص','Responsive and customizable design')}</li><li>{t('تعليمات تشغيل وتخصيص','Setup and customization notes')}</li></ul><strong className="detail-price">{money(selectedTemplate.price)}</strong><button className="button button-dark" onClick={() => { addToCart({ id: selectedTemplate.id, name: ar ? selectedTemplate.name : selectedTemplate.categoryEn, price: selectedTemplate.price, qty: 1, kind: 'template' }); window.history.pushState({}, '', pathForPage('templates')); setSelectedTemplate(null) }}>{t('أضف إلى السلة','Add to cart')}</button></div></div> : <div className="product-grid">{visibleTemplates.map(templateCard)}{visibleTemplates.length === 0 && <p className="empty-state">{t('لا توجد قوالب مطابقة للبحث.','No templates match your search.')}</p>}</div>}
    </section>}

    {page === 'services' && <section className="page-section"><div className="page-heading"><div className="eyebrow"><span />{t('حلول حسب الطلب','MADE FOR YOUR BUSINESS')}</div><h1>{t('خدمات التطوير الرقمي','Digital development services')}</h1><p>{t('صف احتياجك وسنراجع التفاصيل لتحديد النطاق والمدة والتكلفة.','Tell us what you need and we will review the scope, timeline, and estimate.')}</p></div>
      <div className="service-grid full-service-grid">{services.map((service,index) => <article className="service-card" key={service.id}><span className="service-number">0{index+1}</span><h3>{ar ? service.title : service.en}</h3><p>{ar ? service.desc : service.enDesc}</p><strong>{service.price}</strong><button onClick={() => document.getElementById('quote-form')?.scrollIntoView({ behavior: 'smooth' })}>{t('اطلب عرض سعر','Request a quote')} ↗</button></article>)}</div>
      <div className="quote-panel" id="quote-form"><div><div className="eyebrow"><span />{t('ابدأ مشروعك','START A PROJECT')}</div><h2>{t('اطلب عرض سعر مخصص','Request a custom quote')}</h2><p>{t('أرسل معلوماتك الأساسية وتفاصيل المشروع.','Send your contact details and a short project brief.')}</p></div>
        {quoteSent ? <div className="success-panel"><strong>{t('تم تسجيل الطلب في هذه الجلسة.','Request captured in this session.')}</strong><p>{t('هذه واجهة تجريبية؛ لم يتم إرسال البيانات إلى خادم بعد.','This is a frontend prototype; the information has not been sent to a server.')}</p><button className="button button-light" onClick={() => setQuoteSent(false)}>{t('إرسال طلب آخر','Send another request')}</button></div> : <form className="quote-form" onSubmit={submitQuote}><label>{t('الاسم','Name')}<input required placeholder={t('اسمك الكامل','Your full name')} /></label><label>{t('البريد الإلكتروني','Email')}<input type="email" required placeholder="name@example.com" /></label><label>{t('نوع الخدمة','Service')}<select required defaultValue=""><option value="" disabled>{t('اختر الخدمة','Choose a service')}</option>{services.map(service => <option key={service.id} value={service.id}>{ar ? service.title : service.en}</option>)}</select></label><label>{t('ميزانيتك التقريبية (ر.س)','Approximate budget (SAR)')}<select defaultValue="">{['أقل من 1,000','1,000 – 3,000','3,000 – 7,000','أكثر من 7,000','غير محدد'].map(value => <option key={value}>{ar ? value : value}</option>)}</select></label><label className="wide-field">{t('تفاصيل المشروع','Project details')}<textarea required rows={4} placeholder={t('اكتب وصفاً مختصراً لما تحتاجه...','Briefly describe what you need...')} /></label><button className="button button-dark" type="submit">{t('إرسال طلب عرض السعر','Submit quote request')} ↗</button></form>}
      </div>
    </section>}

    {page === 'hosting' && <section className="page-section"><div className="page-heading"><div className="eyebrow"><span />{t('استضافة ويبورا','WEBORA HOSTING')}</div><h1>{t('استضافة بسيطة وواضحة','Hosting made straightforward')}</h1><p>{t('باقات شهرية مبدئية. تفاصيل الموارد والتوفر النهائي تؤكد قبل تفعيل الخدمة.','Starter monthly plans. Final resources and availability are confirmed before activation.')}</p></div><div className="billing-switch"><span>{t('دورة الفوترة','Billing cycle')}</span><div><button className={billingCycle === 'monthly' ? 'active' : ''} onClick={() => setBillingCycle('monthly')}>{t('شهري','Monthly')}</button><button className={billingCycle === 'annual' ? 'active' : ''} onClick={() => setBillingCycle('annual')}>{t('سنوي','Yearly')} <small>{t('شهران مجاناً','2 months free')}</small></button></div></div><div className="hosting-grid">{hostingPlans.map(plan => <article className={plan.featured ? 'hosting-card featured' : 'hosting-card'} key={plan.id}>{plan.featured && <span className="plan-tag">{t('الأكثر اختياراً','POPULAR')}</span>}<h2>{ar ? plan.name : plan.en}</h2><div className="plan-price">{money(billingCycle === 'annual' ? plan.annualPrice : plan.price)}<small> / {billingCycle === 'annual' ? t('سنوياً','year') : ar ? plan.period : plan.enPeriod}</small></div><ul>{(ar ? plan.features : plan.enFeatures).map(feature => <li key={feature}>✓ {feature}</li>)}</ul><button className={plan.featured ? 'button button-dark' : 'button button-light'} onClick={() => { addToCart({ id: 'hosting-'+plan.id, name: t('استضافة '+plan.name, plan.en+' hosting'), price: billingCycle === 'annual' ? plan.annualPrice : plan.price, qty: 1, kind: 'hosting' }); navigate('cart') }}>{t('اختر الباقة','Choose plan')}</button></article>)}</div><div className="domain-panel"><div><h2>{t('ابحث عن نطاقك','Find your domain')}</h2><p>{t('تحقق من صحة اسم النطاق ثم تواصل معنا لفحص التوفر والتسجيل يدوياً.','Check the domain format, then contact us to verify availability and registration manually.')}</p><div className="domain-search"><input value={domainName} onChange={event => { setDomainName(event.target.value); setDomainMessage('') }} placeholder="yourbrand.com" aria-label={t('اسم النطاق','Domain name')} /><button className="button button-dark" onClick={checkDomain}>{t('تحقق من النطاق','Check domain')}</button></div>{domainMessage && <p className="domain-feedback" role="status">{domainMessage}</p>}</div><a className="button button-light" href="https://wa.me/966503104101" target="_blank" rel="noreferrer">{t('استفسر عبر واتساب','Ask on WhatsApp')} ↗</a></div><p className="disclaimer">{t('تنبيه: الباقات المعروضة أسعار استرشادية في نموذج الواجهة. لا يتم إنشاء اشتراك أو تفعيل استضافة تلقائياً في هذه النسخة.','Notice: displayed plans are indicative frontend prices. This prototype does not create or activate hosting subscriptions.')}</p></section>}

    {page === 'cart' && <section className="page-section narrow-page"><div className="page-heading"><div className="eyebrow"><span />{t('مراجعة مشترياتك','YOUR SELECTION')}</div><h1>{t('سلة التسوق','Shopping cart')}</h1></div>{cart.length === 0 ? <div className="empty-state"><h2>{t('سلتك فارغة حالياً','Your cart is currently empty')}</h2><p>{t('أضف قالباً أو اختر باقة استضافة للمتابعة.','Add a template or choose a hosting plan to continue.')}</p><button className="button button-dark" onClick={() => navigate('templates')}>{t('تصفح القوالب','Browse templates')} ↗</button></div> : <div className="cart-layout"><div className="cart-lines">{cart.map(item => <article className="cart-line" key={item.id}><div><span className="product-category">{item.kind === 'template' ? t('منتج رقمي','Digital product') : t('استضافة','Hosting')}</span><h3>{item.name}</h3><strong>{money(item.price)}</strong></div><div className="quantity-control"><button onClick={() => changeQty(item.id,-1)} aria-label="Decrease">−</button><span>{item.qty}</span><button onClick={() => changeQty(item.id,1)} aria-label="Increase">+</button></div><button className="remove-line" onClick={() => setCart(current => current.filter(line => line.id !== item.id))}>{t('إزالة','Remove')}</button></article>)}</div><aside className="order-summary"><h2>{t('ملخص الطلب','Order summary')}</h2><div><span>{t('المجموع الفرعي','Subtotal')}</span><strong>{money(subtotal)}</strong></div><div className="coupon-box"><label>{t('رمز الخصم التجريبي','Demo coupon code')}<input value={couponCode} onChange={event => { setCouponCode(event.target.value); setCouponApplied(false) }} placeholder="WEBORA10" /></label><button onClick={() => setCouponApplied(couponCode.trim().toUpperCase() === 'WEBORA10')}>{t('تطبيق','Apply')}</button></div>{couponApplied && <p className="coupon-success">{t('تم تطبيق خصم تجريبي 10%.','Demo 10% discount applied.')}</p>}<div><span>{t('الخصم','Discount')}</span><strong>-{money(discount)}</strong></div><div><span>{t('الضريبة','Tax')}</span><span>{t('تحدد عند الدفع','Calculated at checkout')}</span></div><div className="summary-total"><span>{t('الإجمالي التقديري','Estimated total')}</span><strong>{money(total)}</strong></div><button className="button button-dark" onClick={() => navigate('checkout')}>{t('متابعة إتمام الطلب','Continue to checkout')} ↗</button></aside></div>}</section>}

    {page === 'checkout' && <section className="page-section narrow-page"><div className="page-heading"><div className="eyebrow"><span />{t('الخطوة الأخيرة','FINAL STEP')}</div><h1>{t('إتمام الطلب','Checkout')}</h1></div>{orderPlaced ? <div className="success-panel"><h2>{t('تم إنشاء طلب تجريبي','Demo order created')}</h2><p>{t('لم يتم تحصيل أي مبلغ ولم يتم إرسال طلب إلى نظام خلفي. عند ربط بوابة دفع وخادم الطلبات ستصبح العملية فعلية.','No payment was collected and no order was sent to a backend. Checkout becomes real after payment and order services are integrated.')}</p><button className="button button-dark" onClick={() => { setOrderPlaced(false); setCart([]); navigate('account') }}>{t('الانتقال إلى حسابي','Go to my account')}</button></div> : <div className="checkout-layout"><form className="quote-form checkout-form" onSubmit={submitCheckout}><label>{t('الاسم الكامل','Full name')}<input required /></label><label>{t('البريد الإلكتروني','Email')}<input type="email" required /></label><label>{t('رقم الجوال','Phone')}<input type="tel" required /></label><label>{t('الدولة','Country')}<input required defaultValue={ar ? 'السعودية' : 'Saudi Arabia'} /></label><label className="wide-field">{t('ملاحظات الطلب','Order notes')}<textarea rows={3} /></label><div className="payment-notice wide-field"><strong>{t('الدفع الإلكتروني غير مفعّل حالياً','Online payment is not enabled')}</strong><p>{t('هذه نسخة تجريبية. لا توجد بوابة دفع مرتبطة ولن يتم خصم أي مبلغ.','This is a demo. No payment gateway is connected and no charge will be made.')}</p></div><button className="button button-dark" type="submit">{t('إنشاء طلب تجريبي','Create demo order')} ↗</button></form><aside className="order-summary"><h2>{t('ملخص الطلب','Order summary')}</h2>{cart.map(item => <div key={item.id}><span>{item.name} × {item.qty}</span><strong>{money(item.price*item.qty)}</strong></div>)}<div className="summary-total"><span>{t('الإجمالي','Total')}</span><strong>{money(total)}</strong></div></aside></div>}</section>}

    {page === 'account' && <section className="page-section narrow-page"><div className="page-heading"><div className="eyebrow"><span />{t('منطقتك الشخصية','YOUR SPACE')}</div><h1>{t('حساب العميل','Customer account')}</h1><p>{t('تابع طلباتك وتنزيلاتك واشتراكاتك من مكان واحد.','Manage your orders, downloads, and subscriptions in one place.')}</p></div>{!signedIn ? <form className="account-panel" onSubmit={(event) => { event.preventDefault(); setSignedIn(true) }}><h2>{t('تسجيل دخول تجريبي','Demo sign in')}</h2><label>{t('البريد الإلكتروني','Email')}<input type="email" required value={accountEmail} onChange={event => setAccountEmail(event.target.value)} placeholder="name@example.com" /></label><label>{t('كلمة المرور','Password')}<input type="password" required minLength={6} placeholder="••••••••" /></label><button className="button button-dark" type="submit">{t('دخول للمعاينة','Sign in to preview')}</button><p className="disclaimer">{t('تسجيل الدخول محلي للمعاينة فقط؛ لا يتم إنشاء حساب حقيقي أو حفظ كلمة المرور.','Local preview sign-in only; no real account is created and no password is stored.')}</p></form> : <div className="account-dashboard"><div className="account-welcome"><div><span className="product-category">{t('مرحباً بك','WELCOME')}</span><h2>{accountEmail}</h2></div><button className="text-link" onClick={() => setSignedIn(false)}>{t('تسجيل الخروج','Sign out')}</button></div><nav className="account-tabs" aria-label={t('أقسام الحساب','Account sections')}>{([{id:'overview',ar:'نظرة عامة',en:'Overview'},{id:'orders',ar:'طلباتي',en:'Orders'},{id:'downloads',ar:'التنزيلات',en:'Downloads'},{id:'subscriptions',ar:'الاشتراكات',en:'Subscriptions'},{id:'support',ar:'الدعم',en:'Support'}] as const).map(tab => <button key={tab.id} className={accountTab === tab.id ? 'active' : ''} onClick={() => setAccountTab(tab.id)}>{ar ? tab.ar : tab.en}</button>)}</nav><div className="account-stat-grid"><article><strong>{orderPlaced ? '1' : '0'}</strong><span>{t('الطلبات','Orders')}</span></article><article><strong>0</strong><span>{t('التنزيلات المتاحة','Available downloads')}</span></article><article><strong>0</strong><span>{t('الاشتراكات النشطة','Active subscriptions')}</span></article></div><div className="account-empty">{accountTab === 'support' ? <><h3>{t('مركز الدعم','Support center')}</h3><p>{t('للاستفسارات أو المساعدة في طلبك، تواصل مع فريق ويبورا مباشرة.','For questions or order assistance, contact the WEBORA team directly.')}</p><a className="button button-dark" href="https://wa.me/966503104101" target="_blank" rel="noreferrer">{t('تواصل مع الدعم','Contact support')} ↗</a></> : <><h3>{accountTab === 'orders' ? t('لا توجد طلبات محفوظة','No saved orders') : accountTab === 'downloads' ? t('لا توجد تنزيلات متاحة','No downloads available') : accountTab === 'subscriptions' ? t('لا توجد اشتراكات نشطة','No active subscriptions') : t('مرحباً بك في ويبورا','Welcome to WEBORA')}</h3><p>{t('هذه معاينة للواجهة فقط. ستظهر بياناتك الفعلية هنا بعد ربط قاعدة البيانات ونظام الحسابات والطلبات.','This is a UI preview only. Your actual data will appear here after the database, accounts, and order services are connected.')}</p><button className="text-link" onClick={() => navigate('templates')}>{t('استكشف القوالب','Explore templates')} ↗</button></>}</div></div>}</section>}


    {page !== 'home' && page !== 'templates' && page !== 'services' && page !== 'hosting' && page !== 'account' && page !== 'cart' && page !== 'checkout' && <section className="page-section narrow-page">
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

    {footer}
  </main>
}

export default App
