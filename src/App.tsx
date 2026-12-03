import { useEffect, useMemo, useState } from 'react'
import { pathForPage, resolvePage, resolveTemplateId, type PageRoute } from './config/routes'
import { readStoredValue, writeStoredValue } from './lib/storage'
import type { CartLine, Template } from './types/storefront'
import { StorefrontProvider, type HostingPlan, type NavigationItem, type Service, type StoreSettings } from './state/StorefrontContext'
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
function App() {
  const [language, setLanguage] = useState<Language>('ar')
  const [page, setPage] = useState<Page>(() => resolvePage(window.location.pathname))
  const [category, setCategory] = useState('الكل')
  const [templates, setTemplates] = useState<Template[]>([])
  const [categories, setCategories] = useState<string[]>(['الكل'])
  const [services, setServices] = useState<Service[]>([])
  const [hostingPlans, setHostingPlans] = useState<HostingPlan[]>([])
  const [navigation, setNavigation] = useState<NavigationItem[]>([])
  const [storeSettings, setStoreSettings] = useState<StoreSettings>({storeName:'WEBORA',tagline:'حلول رقمية تصنع حضورك القادم',supportEmail:'',whatsapp:'+966503104101',currency:'SAR',locale:'ar'})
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
  const [accountTab, setAccountTab] = useState<'overview' | 'orders' | 'downloads' | 'subscriptions' | 'support'>('overview')
  const ar = language === 'ar'
  useEffect(() => { writeStoredValue('webora.cart', cart) }, [cart])
  useEffect(() => { let active = true; api.get<{ data?: { email?: string } }>('/api/v1/auth/me').then(response => { if (active && response.data.data?.email) { setAccountEmail(response.data.data.email); setSignedIn(true) } }).catch(() => undefined); return () => { active = false } }, [])

  useEffect(() => {
    if (!getApiBaseUrl()) {
      setTemplates([])
      setCategories(['الكل'])
      return
    }
    let cancelled = false
    type CatalogCategory = { id: string; name: string; nameEn?: string }
    type CatalogProduct = { id: string; slug: string; name: string; description?: string; descriptionEn?: string; price: number; categoryId: string; categoryName?: string; categoryNameEn?: string; featured?: boolean; imageUrl?: string; stack?: string }
    void Promise.all([
      api.get<{ data: CatalogCategory[] }>('/api/v1/catalog/categories'),
      api.get<{ data: CatalogProduct[]; meta?: { total?: number } }>('/api/v1/catalog/products?page=1&pageSize=100'),
    ]).then(([categoryResponse, productResponse]) => {
      if (cancelled) return
      const categoryRows = categoryResponse.data.data ?? []
      const productRows = productResponse.data.data ?? []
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
      }
    })
    return () => { cancelled = true }
  }, [])
  useEffect(() => {
    if (!getApiBaseUrl()) { setServices([]); setHostingPlans([]); setNavigation([]); return }
    let cancelled = false
    void Promise.allSettled([
      api.get<{data:Service[]}>('/api/v1/services'),
      api.get<{data:HostingPlan[]}>('/api/v1/hosting/plans'),
      api.get<{data:NavigationItem[]}>('/api/v1/content/navigation'),
      api.get<{data:StoreSettings}>('/api/v1/content/store-settings'),
    ]).then(results => {
      if (cancelled) return
      const [serviceResult, hostingResult, navigationResult, settingsResult] = results
      if (serviceResult.status === 'fulfilled') setServices(Array.isArray(serviceResult.value.data.data) ? serviceResult.value.data.data : [])
      if (hostingResult.status === 'fulfilled') setHostingPlans(Array.isArray(hostingResult.value.data.data) ? hostingResult.value.data.data : [])
      if (navigationResult.status === 'fulfilled') setNavigation(Array.isArray(navigationResult.value.data.data) ? navigationResult.value.data.data : [])
      if (settingsResult.status === 'fulfilled' && settingsResult.value.data.data) { const settings = settingsResult.value.data.data; setStoreSettings(current => ({...current,...settings})); if (settings.locale) setLanguage(settings.locale) }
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
  const visibleTemplates = useMemo(() => templates.filter(item => (category === 'الكل' || item.category === category) && (item.name.toLowerCase().includes(search.toLowerCase()) || item.description.toLowerCase().includes(search.toLowerCase()) || item.categoryEn.toLowerCase().includes(search.toLowerCase()))), [category, search])

  const navigate = (next: Page) => { window.history.pushState({}, '', pathForPage(next)); setPage(next); setSelectedTemplate(null); setNotice(''); setMobileMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const addToCart = (line: CartLine) => {
    setCart(current => current.some(item => item.id === line.id) ? current.map(item => item.id === line.id ? { ...item, qty: item.qty + 1 } : item) : [...current, line])
    setNotice(t('تمت إضافة المنتج إلى السلة.', 'Item added to cart.'))
  }
  const changeQty = (id: string, delta: number) => setCart(current => current.map(item => item.id === id ? { ...item, qty: item.qty + delta } : item).filter(item => item.qty > 0))
  const header = (
    <>
      <div className="announcement"><span className="announcement-dot" />{storeSettings.tagline || t('حلول رقمية تصنع حضورك القادم', 'Digital solutions for what comes next')}</div>
      <header className="site-header commerce-header">
        <button className="brand brand-button" onClick={() => navigate('home')} aria-label="WEBORA home"><span className="brand-mark">W</span><span>{storeSettings.storeName || 'WEBORA'}<span className="brand-period">.</span></span></button>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.filter(item => item.group === 'header').map(item => <button key={item.id} onClick={() => navigate(resolvePage(item.href))}>{ar ? item.label : item.labelEn || item.label}</button>)}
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
        {navigation.filter(item => item.group === 'header').map(item => <button key={item.id} onClick={() => navigate(resolvePage(item.href))}>{ar ? item.label : item.labelEn || item.label}<span>↗</span></button>)}
        <div className="mobile-navigation-divider" />
        <button onClick={() => navigate('account')}>{t('حسابي','My account')}<span>♙</span></button>
        <button onClick={() => navigate('cart')}>{t('سلة التسوق','Shopping cart')}<span>{count}</span></button>
        <button onClick={() => navigate('contact')}>{t('تواصل معنا','Contact us')}<span>↗</span></button>
        <div className="mobile-navigation-locale"><span>{t('اللغة','Language')}</span><button onClick={() => setLanguage(ar ? 'en' : 'ar')}>{ar ? 'English' : 'العربية'} ↗</button></div>
      </nav>
    </>
  )

  const footer = <footer className="site-footer commerce-footer">
    <button className="brand brand-button" onClick={() => navigate('home')}><span className="brand-mark">W</span><span>{storeSettings.storeName || 'WEBORA'}<span className="brand-period">.</span></span></button>
    <p>{storeSettings.tagline || t('حلول رقمية تُصمم لتناسب طموحك.','Digital solutions designed around your ambition.')}</p>
    <nav className="footer-nav" aria-label={t('روابط المتجر','Store links')}>
      {navigation.filter(item => item.group === 'footer').map(item => <button key={item.id} onClick={() => navigate(resolvePage(item.href))}>{ar ? item.label : item.labelEn || item.label}</button>)}
    </nav>
    {storeSettings.whatsapp && <a href={'https://wa.me/' + storeSettings.whatsapp.replace(/[^0-9]/g, '')} target="_blank" rel="noreferrer">WhatsApp ↗</a>}
    <span>© {new Date().getFullYear()} {storeSettings.storeName || 'WEBORA'}</span>
  </footer>

  if (window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/')) return <AdminApp />

  return <StorefrontProvider value={{ page, ar, t, navigate, templates, services, navigation, storeSettings, categories, category, setCategory, setPage, search, setSearch, selectedTemplate, setSelectedTemplate, money, addToCart, visibleTemplates, billingCycle, setBillingCycle, hostingPlans, domainName, setDomainName, domainMessage, setDomainMessage, checkDomain, cart, changeQty, subtotal, total, setCart, signedIn, setSignedIn, accountEmail, setAccountEmail, accountTab, setAccountTab }}>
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
