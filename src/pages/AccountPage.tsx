import { useStorefront } from '../state/StorefrontContext'

export function AccountPage() {
  const { page, ar, t, signedIn, setSignedIn, accountEmail, setAccountEmail, accountTab, setAccountTab, navigate } = useStorefront()
  const tabs = [
    { id: 'overview', ar: 'نظرة عامة', en: 'Overview', icon: '⌂' },
    { id: 'orders', ar: 'طلباتي', en: 'Orders', icon: '▤' },
    { id: 'downloads', ar: 'التنزيلات', en: 'Downloads', icon: '↓' },
    { id: 'subscriptions', ar: 'الاشتراكات', en: 'Subscriptions', icon: '◷' },
    { id: 'support', ar: 'الدعم والمساعدة', en: 'Support', icon: '?' },
  ] as const

  if (page !== 'account') return null

  return (
    <section className="page-section account-page">
      <div className="account-page-heading">
        <div><div className="eyebrow"><span />{t('مساحة العميل','CUSTOMER SPACE')}</div><h1>{t('حسابك في ويبورا','Your WEBORA account')}</h1><p>{t('كل ما يتعلق بطلباتك وخدماتك واشتراكاتك في مكان واحد.','Your orders, services, and subscriptions, all in one place.')}</p></div>
        {signedIn && <button className="account-signout" onClick={() => setSignedIn(false)}>{t('تسجيل الخروج','Sign out')} ↗</button>}
      </div>
      {!signedIn ? (
        <div className="account-auth-layout">
          <div className="account-auth-aside"><span className="account-auth-mark">W.</span><span className="account-auth-kicker">{t('مرحباً بعودتك','WELCOME BACK')}</span><h2>{t('مساحتك الرقمية، أقرب إليك.','Your digital space, within reach.')}</h2><p>{t('سجّل الدخول لمتابعة مشترياتك وإدارة خدماتك والوصول إلى ملفاتك.','Sign in to manage purchases, services, and your files.')}</p><div className="account-auth-benefits"><span>✓ {t('متابعة الطلبات','Track orders')}</span><span>✓ {t('إدارة الاشتراكات','Manage subscriptions')}</span><span>✓ {t('الوصول إلى التنزيلات','Access downloads')}</span></div></div>
          <form className="account-panel account-auth-form" onSubmit={(event) => { event.preventDefault(); setSignedIn(true) }}>
            <div><span className="product-category">{t('بوابة العميل','CLIENT PORTAL')}</span><h2>{t('تسجيل الدخول','Sign in')}</h2><p>{t('أدخل بيانات حسابك للمتابعة.','Enter your account details to continue.')}</p></div>
            <label>{t('البريد الإلكتروني','Email address')}<input type="email" autoComplete="email" required value={accountEmail} onChange={event => setAccountEmail(event.target.value)} placeholder="name@example.com" /></label>
            <label>{t('كلمة المرور','Password')}<input type="password" autoComplete="current-password" required minLength={6} placeholder="••••••••" /></label>
            <button className="account-forgot" type="button" onClick={() => navigate('contact')}>{t('هل نسيت كلمة المرور؟','Forgot password?')}</button>
            <button className="button button-dark account-submit" type="submit">{t('الدخول إلى حسابي','Sign in to account')} <span>↗</span></button>
            <p className="account-auth-footnote">{t('ليس لديك حساب؟','New to WEBORA?')} <button type="button" onClick={() => navigate('contact')}>{t('تواصل معنا','Contact us')}</button></p>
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
            <div className="account-main-heading"><div><span className="product-category">{t('لوحة العميل','CUSTOMER DASHBOARD')}</span><h2>{accountTab === 'overview' ? t('نظرة عامة','Overview') : tabs.find(tab => tab.id === accountTab)?.[ar ? 'ar' : 'en']}</h2><p>{t('مرحباً بك، يسعدنا وجودك معنا.','Welcome back. It is good to have you here.')}</p></div><span className="account-status"><i />{t('الحساب','ACCOUNT')}</span></div>
            {accountTab === 'overview' ? <>
              <div className="account-stat-grid"><article><span className="account-stat-icon">▤</span><strong>0</strong><span>{t('إجمالي الطلبات','Total orders')}</span></article><article><span className="account-stat-icon">↓</span><strong>0</strong><span>{t('التنزيلات','Downloads')}</span></article><article><span className="account-stat-icon">◷</span><strong>0</strong><span>{t('الاشتراكات النشطة','Active subscriptions')}</span></article></div>
              <div className="account-content-card"><div className="account-card-heading"><div><h3>{t('أحدث الطلبات','Recent orders')}</h3><p>{t('تابع مشترياتك وحالة طلباتك.','Keep track of purchases and order status.')}</p></div><button onClick={() => setAccountTab('orders')}>{t('عرض الكل','View all')} ↗</button></div><div className="account-empty"><span className="account-empty-icon">▤</span><h3>{t('لا توجد طلبات حتى الآن','No orders yet')}</h3><p>{t('عندما تطلب أحد منتجاتنا أو خدماتنا، ستجد تفاصيله هنا.','When you place an order, its details will appear here.')}</p><button className="button button-dark" onClick={() => navigate('templates')}>{t('استكشف المتجر','Explore store')} ↗</button></div></div>
            </> : accountTab === 'support' ? <div className="account-content-card account-support-card"><span className="account-empty-icon">?</span><h3>{t('كيف يمكننا مساعدتك؟','How can we help?')}</h3><p>{t('تواصل مع فريق ويبورا للحصول على المساعدة بشأن حسابك أو طلباتك أو خدماتك.','Contact the WEBORA team for help with your account, orders, or services.')}</p><a className="button button-dark" href="https://wa.me/966503104101" target="_blank" rel="noreferrer">{t('تواصل مع الدعم','Contact support')} ↗</a></div> : <div className="account-content-card"><div className="account-card-heading"><div><h3>{tabs.find(tab => tab.id === accountTab)?.[ar ? 'ar' : 'en']}</h3><p>{accountTab === 'orders' ? t('جميع مشترياتك وطلبات الخدمات.','Your purchases and service orders.') : accountTab === 'downloads' ? t('ملفاتك ومنتجاتك الرقمية.','Your files and digital products.') : t('إدارة خططك وخدماتك المستمرة.','Manage your ongoing plans and services.')}</p></div></div><div className="account-empty"><span className="account-empty-icon">{accountTab === 'orders' ? '▤' : accountTab === 'downloads' ? '↓' : '◷'}</span><h3>{accountTab === 'orders' ? t('لا توجد طلبات','No orders') : accountTab === 'downloads' ? t('لا توجد تنزيلات متاحة','No downloads available') : t('لا توجد اشتراكات نشطة','No active subscriptions')}</h3><p>{t('ستظهر العناصر المرتبطة بحسابك في هذا القسم.','Items associated with your account will appear in this section.')}</p>{accountTab === 'orders' && <button className="text-link" onClick={() => navigate('templates')}>{t('تصفح المنتجات','Browse products')} ↗</button>}</div></div>}
          </div>
        </div>
      )}
    </section>
  )
}
