import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { pathForPage, resolvePage, resolveTemplateId, type PageRoute } from './config/routes'
import { readStoredValue, writeStoredValue } from './lib/storage'
import { categories, hostingPlans, services, templates, type CartLine, type Template } from './data/catalog'
import { StorefrontProvider } from './state/StorefrontContext'
import { HomePage } from './pages/HomePage'
import { TemplatesPage } from './pages/TemplatesPage'
import { ServicesPage } from './pages/ServicesPage'
import { HostingPage } from './pages/HostingPage'
import { CartPage } from './pages/CartPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { AccountPage } from './pages/AccountPage'
import { ContentPage } from './pages/ContentPage'

type Language = 'ar' | 'en'
type Page = PageRoute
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [domainName, setDomainName] = useState('')
  const [domainMessage, setDomainMessage] = useState('')
  const [couponCode, setCouponCode] = useState('')
  const [couponApplied, setCouponApplied] = useState(false)
  const [accountTab, setAccountTab] = useState<'overview' | 'orders' | 'downloads' | 'subscriptions' | 'support'>('overview')
  const ar = language === 'ar'
  useEffect(() => { writeStoredValue('webora.cart', cart) }, [cart])
  useEffect(() => {
    const handlePopState = () => { const pathname = window.location.pathname; const templateId = resolveTemplateId(pathname); setPage(resolvePage(pathname)); setSelectedTemplate(templates.find(item => item.id === templateId) ?? null); setNotice(''); setMobileMenuOpen(false) }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])
  useEffect(() => {
    if (!mobileMenuOpen) return
    const handleEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileMenuOpen(false) }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [mobileMenuOpen])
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

  const navigate = (next: Page) => { window.history.pushState({}, '', pathForPage(next)); setPage(next); setSelectedTemplate(null); setNotice(''); setMobileMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }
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
          <button className={mobileMenuOpen ? 'mobile-menu-toggle is-open' : 'mobile-menu-toggle'} type="button" aria-label={mobileMenuOpen ? t('إغلاق القائمة','Close menu') : t('فتح القائمة','Open menu')} aria-expanded={mobileMenuOpen} aria-controls="mobile-navigation" onClick={() => setMobileMenuOpen(value => !value)}>
            <span /><span /><span />
          </button>
        </div>
      </header>
      <div className={mobileMenuOpen ? 'mobile-menu-backdrop is-visible' : 'mobile-menu-backdrop'} onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
      <nav id="mobile-navigation" className={mobileMenuOpen ? 'mobile-navigation is-open' : 'mobile-navigation'} aria-label={t('التنقل الرئيسي','Primary navigation')} aria-hidden={!mobileMenuOpen}>
        <div className="mobile-navigation-head"><span>{t('القائمة الرئيسية','MAIN MENU')}</span><button type="button" onClick={() => setMobileMenuOpen(false)} aria-label={t('إغلاق القائمة','Close menu')}>×</button></div>
        <button onClick={() => navigate('home')}>{t('الرئيسية','Home')}<span>↗</span></button>
        <button onClick={() => navigate('templates')}>{t('القوالب','Templates')}<span>↗</span></button>
        <button onClick={() => navigate('services')}>{t('الخدمات','Services')}<span>↗</span></button>
        <button onClick={() => navigate('hosting')}>{t('الاستضافة','Hosting')}<span>↗</span></button>
        <div className="mobile-navigation-divider" />
        <button onClick={() => navigate('account')}>{t('حسابي','My account')}<span>♙</span></button>
        <button onClick={() => navigate('cart')}>{t('سلة التسوق','Shopping cart')}<span>{count}</span></button>
        <button onClick={() => navigate('contact')}>{t('تواصل معنا','Contact us')}<span>↗</span></button>
        <div className="mobile-navigation-locale"><span>{t('اللغة','Language')}</span><button onClick={() => setLanguage(ar ? 'en' : 'ar')}>{ar ? 'English' : 'العربية'} ↗</button></div>
      </nav>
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

  return <StorefrontProvider value={{ page, ar, t, navigate, templates, services, categories, category, setCategory, setPage, search, setSearch, selectedTemplate, setSelectedTemplate, money, addToCart, visibleTemplates, quoteSent, setQuoteSent, submitQuote, billingCycle, setBillingCycle, hostingPlans, domainName, setDomainName, domainMessage, setDomainMessage, checkDomain, cart, changeQty, subtotal, discount, couponCode, setCouponCode, setCouponApplied, couponApplied, total, setCart, orderPlaced, submitCheckout, setOrderPlaced, signedIn, setSignedIn, accountEmail, setAccountEmail, accountTab, setAccountTab }}>
  <main className={ar ? 'app arabic commerce-app' : 'app english commerce-app'} dir={ar ? 'rtl' : 'ltr'} lang={language}>
    {header}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}

    <HomePage />

    <TemplatesPage />

    <ServicesPage />

    <HostingPage />

    <CartPage />

    <CheckoutPage />

    <AccountPage />

    <ContentPage />

    {footer}
  </main>
  </StorefrontProvider>
}

export default App
