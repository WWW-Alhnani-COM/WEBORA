import { useEffect, useMemo, useState } from 'react'
import { pathForPage, resolvePage, resolveTemplateId, type PageRoute } from './config/routes'
import { readStoredValue, writeStoredValue } from './lib/storage'
import type { CartLine, Template } from './data/catalog'
import { StorefrontProvider } from './state/StorefrontContext'
import { api, getApiBaseUrl } from './lib/api'
import { HomePage } from './pages/HomePage'
import { TemplatesPage } from './pages/TemplatesPage'
import { ServicesPage } from './pages/ServicesPage'
import { HostingPage } from './pages/HostingPage'
import { CartPage } from './pages/CartPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { AccountPage } from './pages/AccountPage'
import { ContentPage } from './pages/ContentPage'
import { AdminApp } from './admin/AdminApp'
import { CustomerNotificationsBell } from './components/account/CustomerNotificationsBell'

type Language = 'ar' | 'en'
type Page = PageRoute
type Service = { id: string; title: string; en: string; desc: string; enDesc: string; price: string; priceEn: string }
type HostingPlan = { id: string; name: string; en: string; price: number; annualPrice: number; period: string; enPeriod: string; features: string[]; enFeatures: string[]; featured?: boolean }
type NavigationLink = { id: string; label: string; labelEn: string; target: string; placement: 'main' | 'footer' | 'mobile'; position: number }
type StoreSettings = { storeName: string; tagline: string; taglineEn: string; announcement: string; announcementEn: string; footerDescription: string; footerDescriptionEn: string; whatsapp: string; supportEmail: string }
function App() {
  const [language, setLanguage] = useState<Language>('ar')
  const [page, setPage] = useState<Page>(() => resolvePage(window.location.pathname))
  const [category, setCategory] = useState('الكل')
  const [templates, setTemplates] = useState<Template[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [hostingPlans, setHostingPlans] = useState<HostingPlan[]>([])
  const [navigationLinks, setNavigationLinks] = useState<NavigationLink[]>([])
  const [storeSettings, setStoreSettings] = useState<StoreSettings>({ storeName: 'WEBORA', tagline: '', taglineEn: '', announcement: 'حلول رقمية تصنع حضورك القادم', announcementEn: 'Digital solutions for what comes next', footerDescription: 'حلول رقمية تُصمم لتناسب طموحك.', footerDescriptionEn: 'Digital solutions designed around your ambition.', whatsapp: '966503104101', supportEmail: '' })
  const [categories, setCategories] = useState<string[]>(['الكل'])
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null)
  const [cart, setCart] = useState<CartLine[]>(() => readStoredValue<CartLine[]>('webora.cart', []))
  const [notice, setNotice] = useState('')
  const [accountEmail, setAccountEmail] = useState('')
  const [signedIn, setSignedIn] = useState(false)
  const [search, setSearch] = useState('')
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [domainName, setDomainName] = useState('')
  const [domainMessage, setDomainMessage] = useState('')
  const [accountTab, setAccountTab] = useState<'overview' | 'profile' | 'orders' | 'downloads' | 'subscriptions' | 'invoices' | 'support'>('overview')
  const ar = language === 'ar'
  useEffect(() => { writeStoredValue('webora.cart', cart) }, [cart])
  useEffect(() => {
    let active = true
    api.get<{ data: Partial<StoreSettings> }>('/api/v1/settings/store')
      .then(response => { if (active) setStoreSettings(current => ({ ...current, ...response.data.data })) })
      .catch(() => undefined)
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    api.get<{ data: NavigationLink[] }>('/api/v1/content/navigation')
      .then(response => { if (active) setNavigationLinks(response.data.data ?? []) })
      .catch(() => { if (active) setNavigationLinks([]) })
    return () => { active = false }
  }, [])

  useEffect(() => { let active = true; api.get<{ data?: { email?: string } }>('/api/v1/auth/me').then(response => { if (active && response.data.data?.email) { setAccountEmail(response.data.data.email); setSignedIn(true) } }).catch(() => undefined); return () => { active = false } }, [])

  useEffect(() => {
    if (!getApiBaseUrl()) {
      setTemplates([])
      setCategories(['الكل'])
      setServices([])
      setHostingPlans([])
      return
    }
    let cancelled = false
    type CatalogCategory = { id: string; name: string; nameEn?: string }
    type CatalogProduct = { id: string; slug: string; name: string; description?: string; descriptionEn?: string; price: number; categoryId: string; categoryName?: string; categoryNameEn?: string; featured?: boolean; imageUrl?: string; stack?: string }
    type ApiService = { id: string; slug: string; name: string; nameEn?: string; description?: string; descriptionEn?: string; priceLabel?: string; priceLabelEn?: string }
    type ApiHostingPlan = { id: string; slug: string; name: string; nameEn?: string; monthlyPrice: number; annualPrice: number; period?: string; enPeriod?: string; features?: string[]; enFeatures?: string[]; featured?: boolean }
    void Promise.all([
      api.get<{ data: CatalogCategory[] }>('/api/v1/catalog/categories'),
      api.get<{ data: CatalogProduct[]; meta?: { total?: number } }>('/api/v1/catalog/products?page=1&pageSize=100'),
      api.get<{ data: ApiService[] }>('/api/v1/services'),
      api.get<{ data: ApiHostingPlan[] }>('/api/v1/hosting/plans'),
    ]).then(([categoryResponse, productResponse, serviceResponse, hostingResponse]) => {
      if (cancelled) return
      const categoryRows = categoryResponse.data.data ?? []
      const productRows = productResponse.data.data ?? []
      setServices((serviceResponse.data.data ?? []).map(item => ({ id: item.slug, title: item.name, en: item.nameEn ?? item.name, desc: item.description ?? '', enDesc: item.descriptionEn ?? item.description ?? '', price: item.priceLabel ?? '', priceEn: item.priceLabelEn ?? item.priceLabel ?? '' })))
      setHostingPlans((hostingResponse.data.data ?? []).map(item => ({ id: item.slug, name: item.name, en: item.nameEn ?? item.name, price: Number(item.monthlyPrice), annualPrice: Number(item.annualPrice), period: item.period ?? 'شهرياً', enPeriod: item.enPeriod ?? 'monthly', features: item.features ?? [], enFeatures: item.enFeatures ?? [], featured: Boolean(item.featured) })))
      const categoryNames = new Map(categoryRows.map(item => [item.id, item.name]))
      setCategories(['الكل', ...categoryRows.map(item => item.name)])
      setTemplates(productRows.map(item => {
        const categoryName = item.categoryName ?? categoryNames.get(item.categoryId) ?? ''
        return {
          id: item.slug,
          name: item.name,
          category: categoryName,
          categoryEn: item.categoryNameEn ?? categoryName,
          description: item.description ?? '',
          descriptionEn: item.descriptionEn ?? item.description ?? '',
          price: Number(item.price),
          badge: item.featured ? 'مميز' : undefined,
          imageUrl: item.imageUrl ?? undefined,
          stack: item.stack ?? 'قالب رقمي',
        }
      }).filter(item => item.id && item.name && Number.isFinite(item.price)))
    }).catch(() => {
      if (!cancelled) {
        setTemplates([])
        setCategories(['الكل'])
        setServices([])
        setHostingPlans([])
      }
    })
    return () => { cancelled = true }
  }, [])
  useEffect(() => {
    const id = resolveTemplateId(window.location.pathname)
    if (id) setSelectedTemplate(templates.find(item => item.id === id) ?? null)
  }, [templates])

  useEffect(() => {
    const handlePopState = () => { const pathname = window.location.pathname; const templateId = resolveTemplateId(pathname); setPage(resolvePage(pathname)); setSelectedTemplate(templates.find(item => item.id === templateId) ?? null); setNotice(''); setMobileMenuOpen(false) }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [templates])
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
  const total = subtotal
  const checkDomain = () => {
    const candidate = domainName.trim().toLowerCase()
    if (!/^(?!-)[a-z0-9-]{2,63}(?<!-)\.(com|net|org|sa|store|site|co)$/.test(candidate)) {
      setDomainMessage(t('أدخل نطاقاً صحيحاً مثل example.com. هذا فحص للصيغة فقط.','Enter a valid domain such as example.com. This checks format only.'))
      return
    }
    setDomainMessage(t('صيغة النطاق صحيحة. التوفر والتسجيل يحتاجان إلى تحقق يدوي.','Domain format looks valid. Availability and registration require a manual check.'))
  }
  const visibleTemplates = useMemo(() => { const query = search.trim().toLocaleLowerCase(); return templates.filter(item => (category === 'الكل' || item.category === category) && (!query || [item.name, item.description, item.category, item.categoryEn].some(value => (value ?? '').toLocaleLowerCase().includes(query)))) }, [templates, category, search])

  const navigate = (next: Page) => { window.history.pushState({}, '', pathForPage(next)); setPage(next); setSelectedTemplate(null); setNotice(''); setMobileMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const addToCart = (line: CartLine) => {
    setCart(current => current.some(item => item.id === line.id) ? current.map(item => item.id === line.id ? { ...item, qty: item.qty + 1 } : item) : [...current, line])
    setNotice(t('تمت إضافة المنتج إلى السلة.', 'Item added to cart.'))
  }
  const changeQty = (id: string, delta: number) => setCart(current => current.map(item => item.id === id ? { ...item, qty: item.qty + delta } : item).filter(item => item.qty > 0))
  const header = (
    <>
      <div className="announcement"><span className="announcement-dot" />{ar ? (storeSettings.announcement || storeSettings.tagline || 'حلول رقمية تصنع حضورك القادم') : (storeSettings.announcementEn || storeSettings.taglineEn || 'Digital solutions for what comes next')}</div>
      <header className="site-header commerce-header">
        <button className="brand brand-button" onClick={() => navigate('home')} aria-label="WEBORA home"><span className="brand-mark">W</span><span>{storeSettings.storeName || 'WEBORA'}<span className="brand-period">.</span></span></button>
        <nav className="main-nav" aria-label="Main navigation">
          {signedIn && <button onClick={() => navigate('home')}>{t('الرئيسية','Home')}</button>}
          {navigationLinks.filter(link => link.placement === 'main').map(link => <button key={link.id} onClick={() => navigate(link.target as Page)}>{ar ? link.label : link.labelEn}</button>)}
        </nav>
        <div className="header-actions">
          <button className="language-switch" onClick={() => setLanguage(ar ? 'en' : 'ar')}>{ar ? 'EN' : 'عربي'} ↗</button>
          {signedIn && <CustomerNotificationsBell ar={ar} t={t} />}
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
        {navigationLinks.filter(link => link.placement === 'mobile').map(link => <button key={link.id} onClick={() => navigate(link.target as Page)}>{ar ? link.label : link.labelEn}<span>↗</span></button>)}
        {navigationLinks.filter(link => link.placement === 'main').map(link => <button key={link.id} onClick={() => navigate(link.target as Page)}>{ar ? link.label : link.labelEn}<span>↗</span></button>)}
        <div className="mobile-navigation-divider" />
        <button onClick={() => navigate('account')}>{t('حسابي','My account')}<span>♙</span></button>
        <button onClick={() => navigate('cart')}>{t('سلة التسوق','Shopping cart')}<span>{count}</span></button>
        
        <div className="mobile-navigation-locale"><span>{t('اللغة','Language')}</span><button onClick={() => setLanguage(ar ? 'en' : 'ar')}>{ar ? 'English' : 'العربية'} ↗</button></div>
      </nav>
    </>
  )

  const footer = <footer className="site-footer commerce-footer">
    <button className="brand brand-button" onClick={() => navigate('home')}><span className="brand-mark">W</span><span>{storeSettings.storeName || 'WEBORA'}<span className="brand-period">.</span></span></button>
    <p>{ar ? storeSettings.footerDescription : (storeSettings.footerDescriptionEn || storeSettings.footerDescription)}</p>
    <nav className="footer-nav" aria-label={t('روابط المتجر','Store links')}>
      {navigationLinks.filter(link => link.placement === 'footer').map(link => <button key={link.id} onClick={() => navigate(link.target as Page)}>{ar ? link.label : link.labelEn}</button>)}
    </nav>
    <a href={`https://wa.me/${storeSettings.whatsapp || "966503104101"}`} target="_blank" rel="noreferrer">WhatsApp ↗</a>
    <span>© {new Date().getFullYear()} {storeSettings.storeName || "WEBORA"}</span>
  </footer>

  if (window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/')) return <AdminApp />

  return <StorefrontProvider value={{ page, ar, whatsapp: storeSettings.whatsapp, t, navigate, templates, services, categories, category, setCategory, setPage, search, setSearch, selectedTemplate, setSelectedTemplate, money, addToCart, visibleTemplates, billingCycle, setBillingCycle, hostingPlans, domainName, setDomainName, domainMessage, setDomainMessage, checkDomain, cart, changeQty, subtotal, total, setCart, signedIn, setSignedIn, accountEmail, setAccountEmail, accountTab, setAccountTab }}>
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
