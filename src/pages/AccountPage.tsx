import { useEffect, useState, type FormEvent } from 'react'
import { useStorefront } from '../state/StorefrontContext'
import { api, apiPaths, ApiError } from '../lib/api'
import { CustomerOrdersPanel } from '../components/account/CustomerOrdersPanel'
import { CustomerSupportPanel } from '../components/account/CustomerSupportPanel'
import { CustomerBillingPanel } from '../components/account/CustomerBillingPanel'

type AuthMode = 'login' | 'register' | 'forgot'
type AuthForm = { name: string; email: string; password: string; confirmPassword: string }
type CustomerProfile = { name: string; email: string; phone: string; country: string }

const initialForm: AuthForm = { name: '', email: '', password: '', confirmPassword: '' }

export function AccountPage() {
  const { page, ar, t, signedIn, setSignedIn, accountEmail, setAccountEmail, accountTab, setAccountTab, money } = useStorefront()
  const [mode, setMode] = useState<AuthMode>('login')
  const [form, setForm] = useState<AuthForm>(initialForm)
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [sessionLoading, setSessionLoading] = useState(false)
  const [customerOrderCount, setCustomerOrderCount] = useState<number | null>(null)
  const [profile, setProfile] = useState<CustomerProfile>({ name: '', email: accountEmail, phone: '', country: 'SA' })
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileNotice, setProfileNotice] = useState('')

  const tabs = [
    { id: 'overview', ar: 'نظرة عامة', en: 'Overview', icon: '⌂' },
    { id: 'profile', ar: 'الملف الشخصي', en: 'Profile', icon: '♙' },
    { id: 'orders', ar: 'طلباتي', en: 'Orders', icon: '▤' },
    { id: 'downloads', ar: 'التنزيلات', en: 'Downloads', icon: '↓' },
    { id: 'subscriptions', ar: 'الاشتراكات', en: 'Subscriptions', icon: '◷' },
    { id: 'invoices', ar: 'الفواتير', en: 'Invoices', icon: '▣' },
    { id: 'support', ar: 'الدعم والمساعدة', en: 'Support', icon: '?' },
  ] as const

  useEffect(() => {
    if (page !== 'account' || signedIn) return
    let active = true
    setSessionLoading(true)
    api.get<{ email?: string }>(apiPaths.auth.me)
      .then(result => {
        if (!active) return
        if (result.data?.email) {
          setAccountEmail(result.data.email)
          setSignedIn(true)
        }
      })
      .catch(() => undefined)
      .finally(() => { if (active) setSessionLoading(false) })
    return () => { active = false }
  }, [page, signedIn, setAccountEmail, setSignedIn])

  useEffect(() => {
    if (page !== 'account' || !signedIn || accountTab !== 'profile') return
    let active = true
    setProfileLoading(true)
    setProfileError('')
    api.get<{ data: CustomerProfile }>(apiPaths.customer.profile)
      .then(response => { if (active) setProfile(response.data.data) })
      .catch(() => { if (active) setProfileError(t('تعذر تحميل الملف الشخصي.','Could not load your profile.')) })
      .finally(() => { if (active) setProfileLoading(false) })
    return () => { active = false }
  }, [page, signedIn, accountTab])

  if (page !== 'account') return null

  const update = (field: keyof AuthForm, value: string) => setForm(current => ({ ...current, [field]: value }))
  const submitAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (authLoading) return
    setAuthLoading(true)
    setAuthError('')
    setAuthMessage('')
    try {
      if (mode === 'forgot') {
        await api.post(apiPaths.auth.forgotPassword, { email: form.email })
        setAuthMessage(t('إذا كان البريد مسجلاً فستصلك تعليمات استعادة كلمة المرور.','If the email is registered, password reset instructions will be sent.'))
      } else {
        if (mode === 'register' && form.password !== form.confirmPassword) {
          setAuthError(t('كلمتا المرور غير متطابقتين.','Passwords do not match.'))
          setAuthLoading(false)
          return
        }
        const path = mode === 'register' ? apiPaths.auth.register : apiPaths.auth.login
        await api.post(path, mode === 'register'
          ? { name: form.name, email: form.email, password: form.password }
          : { email: form.email, password: form.password })
        setAccountEmail(form.email)
        setSignedIn(true)
        setForm(initialForm)
      }
    } catch (error) {
      setAuthError(error instanceof ApiError && error.message
        ? error.message
        : t('تعذر إكمال العملية. تحقق من البيانات وحاول مرة أخرى.','We could not complete this action. Please review your details and try again.'))
    } finally {
      setAuthLoading(false)
    }
  }

  const submitProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (profileSaving) return
    setProfileSaving(true)
    setProfileError('')
    setProfileNotice('')
    try {
      const response = await api.put<{ data: CustomerProfile }>(apiPaths.customer.profile, {
        name: profile.name, phone: profile.phone, country: profile.country,
      })
      setProfile(response.data.data)
      setProfileNotice(t('تم حفظ بياناتك بنجاح.','Your profile has been saved.'))
    } catch (error) {
      setProfileError(error instanceof ApiError ? error.message : t('تعذر حفظ بياناتك حالياً.','Could not save your profile right now.'))
    } finally {
      setProfileSaving(false)
    }
  }

  const signOut = async () => {
    try { await api.post(apiPaths.auth.logout) } catch { /* local UI still returns to the sign-in screen */ }
    setSignedIn(false)
    setAccountTab('overview')
    setMode('login')
  }

  const authTitle = mode === 'register' ? t('إنشاء حساب جديد','Create your account') : mode === 'forgot' ? t('استعادة كلمة المرور','Reset your password') : t('تسجيل الدخول','Sign in')
  const authDescription = mode === 'register' ? t('أنشئ حسابك لمتابعة مشترياتك وخدماتك.','Create an account to manage your purchases and services.') : mode === 'forgot' ? t('أدخل بريدك الإلكتروني لاستلام تعليمات الاستعادة.','Enter your email to receive password reset instructions.') : t('أدخل بيانات حسابك للمتابعة.','Enter your account details to continue.')

  return (
    <section className="page-section account-page">
      <div className="account-page-heading">
        <div><div className="eyebrow"><span />{t('مساحة العميل','CUSTOMER SPACE')}</div><h1>{t('حسابك في ويبورا','Your WEBORA account')}</h1><p>{t('كل ما يتعلق بطلباتك وخدماتك واشتراكاتك في مكان واحد.','Your orders, services, and subscriptions, all in one place.')}</p></div>
        {signedIn && <button className="account-signout" onClick={signOut}>{t('تسجيل الخروج','Sign out')} ↗</button>}
      </div>
      {!signedIn ? (
        <div className="account-auth-layout">
          <div className="account-auth-aside"><span className="account-auth-mark">W.</span><span className="account-auth-kicker">{t('مساحة عملائك','CUSTOMER PORTAL')}</span><h2>{t('مساحتك الرقمية، أقرب إليك.','Your digital space, within reach.')}</h2><p>{t('تابع مشترياتك وطلباتك واشتراكاتك وملفاتك من مكان واحد.','Manage your purchases, orders, subscriptions, and files in one place.')}</p><div className="account-auth-benefits"><span>✓ {t('متابعة الطلبات','Track orders')}</span><span>✓ {t('إدارة الاشتراكات','Manage subscriptions')}</span><span>✓ {t('الوصول إلى التنزيلات','Access downloads')}</span></div></div>
          <form className="account-panel account-auth-form" onSubmit={submitAuth}>
            <div><span className="product-category">{t('بوابة العميل','CLIENT PORTAL')}</span><h2>{authTitle}</h2><p>{authDescription}</p></div>
            {sessionLoading && <div className="form-feedback" role="status">{t('جارٍ التحقق من الجلسة…','Checking your session…')}</div>}
            {mode === 'register' && <label>{t('الاسم الكامل','Full name')}<input required minLength={2} autoComplete="name" value={form.name} onChange={event => update('name', event.target.value)} /></label>}
            <label>{t('البريد الإلكتروني','Email address')}<input type="email" autoComplete="email" required value={form.email} onChange={event => update('email', event.target.value)} placeholder="name@example.com" /></label>
            {mode !== 'forgot' && <label>{t('كلمة المرور','Password')}<input type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required minLength={12} value={form.password} onChange={event => update('password', event.target.value)} /></label>}
            {mode === 'register' && <label>{t('تأكيد كلمة المرور','Confirm password')}<input type="password" autoComplete="new-password" required minLength={12} value={form.confirmPassword} onChange={event => update('confirmPassword', event.target.value)} /></label>}
            {mode === 'login' && <button className="account-forgot" type="button" onClick={() => { setMode('forgot'); setAuthError(''); setAuthMessage('') }}>{t('هل نسيت كلمة المرور؟','Forgot password?')}</button>}
            {authError && <div className="form-feedback form-feedback-error" role="alert">{authError}</div>}
            {authMessage && <div className="form-feedback form-feedback-success" role="status">{authMessage}</div>}
            <button className="button button-dark account-submit" type="submit" disabled={authLoading}>{authLoading ? t('جارٍ المعالجة…','Please wait…') : mode === 'forgot' ? t('إرسال تعليمات الاستعادة','Send reset instructions') : mode === 'register' ? t('إنشاء الحساب','Create account') : t('الدخول إلى حسابي','Sign in to account')} <span>↗</span></button>
            <p className="account-auth-footnote">
              {mode === 'login' ? t('ليس لديك حساب؟','New to WEBORA?') : t('لديك حساب بالفعل؟','Already have an account?')}
              <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setAuthError(''); setAuthMessage('') }}>{mode === 'login' ? t('إنشاء حساب','Create account') : t('تسجيل الدخول','Sign in')}</button>
            </p>
            {mode === 'forgot' && <button className="text-link" type="button" onClick={() => setMode('login')}>{t('العودة لتسجيل الدخول','Back to sign in')}</button>}
          </form>
        </div>
      ) : (
        <div className="account-workspace">
          <aside className="account-sidebar">
            <div className="account-profile"><div className="account-avatar">{(accountEmail.trim()[0] || 'W').toUpperCase()}</div><div><strong>{accountEmail}</strong><span>{t('حساب العميل','Customer account')}</span></div></div>
            <nav className="account-sidebar-nav" aria-label={t('قائمة الحساب','Account navigation')}>
              {tabs.map(tab => <button key={tab.id} className={accountTab === tab.id ? 'active' : ''} onClick={() => setAccountTab(tab.id)}><span className="account-nav-icon">{tab.icon}</span>{ar ? tab.ar : tab.en}<span className="account-nav-arrow">↗</span></button>)}
            </nav>
            <button className="account-sidebar-help" onClick={() => setAccountTab('support')}><span>?</span><div><strong>{t('تحتاج إلى مساعدة؟','Need help?')}</strong><small>{t('فريقنا هنا لمساعدتك','Our team is here to help')}</small></div></button>
          </aside>
          <div className="account-main">
            <div className="account-main-heading"><div><span className="product-category">{t('لوحة العميل','CUSTOMER DASHBOARD')}</span><h2>{accountTab === 'overview' ? t('نظرة عامة','Overview') : tabs.find(tab => tab.id === accountTab)?.[ar ? 'ar' : 'en']}</h2><p>{t('مرحباً بك، يسعدنا وجودك معنا.','Welcome back.')}</p></div><span className="account-status"><i />{t('الحساب','ACCOUNT')}</span></div>
            {accountTab === 'profile' ? <div className="account-content-card">
              <div className="account-card-heading"><div><h3>{t('الملف الشخصي','Profile details')}</h3><p>{t('حدّث بيانات التواصل المرتبطة بحسابك.','Update the contact details associated with your account.')}</p></div></div>
              {profileLoading ? <div className="account-empty">{t('جارٍ تحميل بياناتك…','Loading your profile…')}</div> : <form className="quote-form" onSubmit={submitProfile}>
                <label>{t('الاسم الكامل','Full name')}<input required minLength={2} maxLength={120} value={profile.name} onChange={event => setProfile(current => ({ ...current, name: event.target.value }))}/></label>
                <label>{t('البريد الإلكتروني','Email')}<input type="email" value={profile.email || accountEmail} disabled/></label>
                <label>{t('رقم الجوال','Phone')}<input required minLength={6} maxLength={40} type="tel" value={profile.phone} onChange={event => setProfile(current => ({ ...current, phone: event.target.value }))}/></label>
                <label>{t('الدولة','Country')}<select value={profile.country} onChange={event => setProfile(current => ({ ...current, country: event.target.value }))}><option value="SA">{t('السعودية','Saudi Arabia')}</option><option value="AE">{t('الإمارات','United Arab Emirates')}</option><option value="YE">{t('اليمن','Yemen')}</option><option value="KW">{t('الكويت','Kuwait')}</option><option value="QA">{t('قطر','Qatar')}</option><option value="BH">{t('البحرين','Bahrain')}</option><option value="OM">{t('عُمان','Oman')}</option><option value="OTHER">{t('دولة أخرى','Other')}</option></select></label>
                {profileError && <div className="form-feedback form-feedback-error wide-field" role="alert">{profileError}</div>}
                {profileNotice && <div className="form-feedback form-feedback-success wide-field" role="status">{profileNotice}</div>}
                <button className="button button-dark wide-field" disabled={profileSaving}>{profileSaving ? t('جارٍ الحفظ…','Saving…') : t('حفظ التغييرات','Save changes')} ↗</button>
              </form>}
            </div> : accountTab === 'overview' ? <>
              <div className="account-stat-grid"><article><span className="account-stat-icon">▤</span><strong>{customerOrderCount === null ? '—' : customerOrderCount}</strong><span>{t('إجمالي الطلبات','Total orders')}</span></article><article><span className="account-stat-icon">↓</span><strong>—</strong><span>{t('التنزيلات','Downloads')}</span></article><article><span className="account-stat-icon">◷</span><strong>—</strong><span>{t('الاشتراكات النشطة','Active subscriptions')}</span></article></div>
              <CustomerOrdersPanel compact ar={ar} t={t} money={amount => money(amount)} onViewAll={() => setAccountTab('orders')} onCountChange={setCustomerOrderCount} />
            </> : accountTab === 'support' ? <CustomerSupportPanel ar={ar} t={t} /> : accountTab === 'orders' ? <CustomerOrdersPanel ar={ar} t={t} money={amount => money(amount)} /> : accountTab === 'subscriptions' ? <CustomerBillingPanel mode="subscriptions" ar={ar} t={t} money={amount => money(amount)} /> : accountTab === 'invoices' ? <CustomerBillingPanel mode="invoices" ar={ar} t={t} money={amount => money(amount)} /> : <div className="account-content-card"><div className="account-card-heading"><div><h3>{tabs.find(tab => tab.id === accountTab)?.[ar ? 'ar' : 'en']}</h3><p>{accountTab === 'downloads' ? t('ملفاتك ومنتجاتك الرقمية.','Your files and digital products.') : t('إدارة خططك وخدماتك المستمرة.','Manage your ongoing plans and services.')}</p></div></div><div className="account-empty"><span className="account-empty-icon">{accountTab === 'downloads' ? '↓' : '◷'}</span><h3>{accountTab === 'downloads' ? t('لا توجد تنزيلات متاحة','No downloads available') : t('لا توجد اشتراكات نشطة','No active subscriptions')}</h3><p>{t('ستظهر العناصر المرتبطة بحسابك في هذا القسم.','Items associated with your account will appear here.')}</p></div></div>}
          </div>
        </div>
      )}
    </section>
  )
}
