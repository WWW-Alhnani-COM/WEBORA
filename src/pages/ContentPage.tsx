import { useEffect, useState, type FormEvent } from 'react'
import { useStorefront } from '../state/StorefrontContext'
import { api, apiPaths } from '../lib/api'

type CmsPage = { title: string; titleEn: string; description?: string; descriptionEn?: string; content?: string }
type CmsArticle = { id: string; title: string; titleEn: string; excerpt?: string; excerptEn?: string; category?: string; categoryEn?: string; target?: string; ctaLabel?: string; ctaLabelEn?: string }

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

export function ContentPage() {
  const { page, ar, t, navigate, whatsapp } = useStorefront()
  const [cmsPage, setCmsPage] = useState<CmsPage | null>(null)
  const [cmsArticles, setCmsArticles] = useState<CmsArticle[]>([])
  const [cmsLoading, setCmsLoading] = useState(false)
  const [contact, setContact] = useState({ name: '', email: '', subject: '', message: '' })
  const [contactStatus, setContactStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [contactError, setContactError] = useState('')

  useEffect(() => {
    let cancelled = false
    setCmsPage(null)
    setCmsArticles([])
    if (page !== 'about' && page !== 'faq' && page !== 'blog' && page !== 'contact' && page !== 'privacy' && page !== 'terms' && page !== 'licenses' && page !== 'refunds') return
    setCmsLoading(true)
    const request = page === 'blog'
      ? Promise.all([
          api.get<{ data: CmsPage }>('/api/v1/content/pages/blog'),
          api.get<{ data: CmsArticle[] }>('/api/v1/content/articles'),
        ]).then(([pageResponse, articleResponse]) => {
          if (!cancelled) {
            setCmsPage(pageResponse.data.data ?? null)
            setCmsArticles(articleResponse.data.data ?? [])
          }
        })
      : api.get<{ data: CmsPage }>(`/api/v1/content/pages/${page}`).then(response => {
          if (!cancelled) setCmsPage(response.data.data ?? null)
        })
    request.catch(() => {
      if (!cancelled) { setCmsPage(null); setCmsArticles([]) }
    }).finally(() => { if (!cancelled) setCmsLoading(false) })
    return () => { cancelled = true }
  }, [page])

  const parsedContent = (() => {
    if (!cmsPage?.content) return {} as Record<string, any>
    try { return JSON.parse(cmsPage.content) as Record<string, any> }
    catch { return {} as Record<string, any> }
  })()

  if (page === 'home' || page === 'templates' || page === 'services' || page === 'hosting' || page === 'account' || page === 'cart' || page === 'checkout') return null

  const title: [string, string] = [cmsPage?.title ?? pageTitles[page][0], cmsPage?.titleEn ?? pageTitles[page][1]]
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
        <h1>{t(title[0], title[1])}</h1>
        <p>{cmsPage ? (ar ? cmsPage.description ?? '' : cmsPage.descriptionEn ?? cmsPage.description ?? '') : page === 'notFound' ? t('عذراً، لم نتمكن من العثور على الصفحة التي تبحث عنها. قد يكون الرابط غير صحيح أو أن الصفحة نُقلت.','Sorry, we could not find the page you requested. The link may be incorrect or the page may have moved.') : page === 'contact' ? t('يسعدنا استقبال استفساراتك ومناقشة مشروعك والإجابة عن أسئلتك.','Contact us with questions, project ideas, or requests for assistance.') : t('يرجى قراءة التفاصيل التالية قبل استخدام خدمات ويبورا أو طلب منتجاتها.','Please review the information on this page.')}</p>
      </div>

      {page === 'notFound' && <div className="empty-state content-empty-state"><span className="account-empty-icon">404</span><h2>{t('هذه الصفحة غير متاحة','This page is unavailable')}</h2><p>{t('يمكنك العودة إلى الصفحة الرئيسية أو استكشاف القوالب والخدمات.','Return to the homepage or explore templates and services.')}</p><div className="not-found-actions"><button className="button button-dark" onClick={() => navigate('home')}>{t('العودة للرئيسية','Back to home')}</button><button className="button button-light" onClick={() => navigate('templates')}>{t('تصفح القوالب','Browse templates')}</button></div></div>}

      {page === 'about' && <div className="content-stack">
        {cmsLoading ? <div className="ad-empty">جارٍ تحميل المحتوى…</div> : cmsPage ? <>
          <article className="static-content-panel"><span className="product-category">{parsedContent.eyebrow || 'WEBORA'}</span><h2>{ar ? parsedContent.heading : parsedContent.headingEn}</h2><p>{ar ? parsedContent.body : parsedContent.bodyEn}</p></article>
          <div className="content-feature-grid">{(parsedContent.features ?? []).map((feature: any, index: number) => <article className="content-feature" key={index}><span>{String(index + 1).padStart(2, '0')}</span><h3>{ar ? feature.title : feature.titleEn}</h3><p>{ar ? feature.body : feature.bodyEn}</p></article>)}</div>
          <div className="content-cta"><div><h2>{ar ? parsedContent.ctaHeading : parsedContent.ctaHeadingEn}</h2><p>{ar ? parsedContent.ctaBody : parsedContent.ctaBodyEn}</p></div><button className="button button-dark" onClick={() => navigate('services')}>{t('استكشف خدماتنا','Explore services')} ↗</button></div>
        </> : <div className="empty-state">تعذر تحميل محتوى الصفحة من قاعدة البيانات.</div>}
      </div>}

      {page === 'contact' && <div className="contact-layout">
        {cmsLoading ? <div className="ad-empty">جارٍ تحميل معلومات التواصل…</div> : <>
          <div className="static-content-panel contact-details"><h2>{ar ? parsedContent.channelsHeading : parsedContent.channelsHeadingEn}</h2><p>{ar ? parsedContent.channelsDescription : parsedContent.channelsDescriptionEn}</p><a className="button button-dark" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">WhatsApp ↗</a><div className="contact-detail-row"><span>{ar ? parsedContent.servicesLabel : parsedContent.servicesLabelEn}</span><button className="text-link" onClick={() => navigate('services')}>{ar ? parsedContent.servicesLink : parsedContent.servicesLinkEn} ↗</button></div><div className="contact-detail-row"><span>{ar ? parsedContent.hostingLabel : parsedContent.hostingLabelEn}</span><button className="text-link" onClick={() => navigate('hosting')}>{ar ? parsedContent.hostingLink : parsedContent.hostingLinkEn} ↗</button></div></div>
          {contactStatus === 'success' ? <div className="success-panel" role="status"><span className="account-empty-icon">✓</span><h2>{ar ? parsedContent.successTitle : parsedContent.successTitleEn}</h2><p>{ar ? parsedContent.successDescription : parsedContent.successDescriptionEn}</p><button className="button button-light" onClick={() => setContactStatus('idle')}>{t('إرسال رسالة أخرى','Send another message')}</button></div> : <form className="quote-form contact-form" onSubmit={submitContact}><h2>{ar ? parsedContent.formHeading : parsedContent.formHeadingEn}</h2><label>{t('الاسم','Name')}<input required minLength={2} value={contact.name} onChange={event => setContact(current => ({...current,name:event.target.value}))} /></label><label>{t('البريد الإلكتروني','Email')}<input type="email" required value={contact.email} onChange={event => setContact(current => ({...current,email:event.target.value}))} /></label><label className="wide-field">{t('الموضوع','Subject')}<input required value={contact.subject} onChange={event => setContact(current => ({...current,subject:event.target.value}))} /></label><label className="wide-field">{t('رسالتك','Your message')}<textarea rows={5} required minLength={10} value={contact.message} onChange={event => setContact(current => ({...current,message:event.target.value}))} /></label>{contactStatus === 'error' && <p className="form-feedback form-feedback-error wide-field" role="alert">{contactError}</p>}<button className="button button-dark wide-field" disabled={contactStatus === 'loading'}>{contactStatus === 'loading' ? t('جارٍ الإرسال…','Sending…') : t('إرسال الرسالة','Send message')} ↗</button></form>}
        </>}
      </div>}

      {page === 'faq' && <div className="static-content-panel faq-list">{cmsLoading ? <div className="ad-empty">جارٍ تحميل الأسئلة…</div> : (parsedContent.faqs ?? []).map((faq: any, index: number) => <details className="static-faq-item" key={faq.question} open={index === 0}><summary>{ar ? faq.question : faq.questionEn}</summary><p>{ar ? faq.answer : faq.answerEn}</p></details>)}{!cmsLoading && !parsedContent.faqs?.length && <div className="empty-state">لا توجد أسئلة منشورة حالياً.</div>}</div>}

      {page === 'blog' && <div className="blog-grid">
        {cmsLoading ? <div className="ad-empty">جارٍ تحميل المقالات…</div> : cmsArticles.map(article => <article className="blog-card" key={article.id}><span className="product-category">{ar ? article.category : article.categoryEn}</span><h2>{ar ? article.title : article.titleEn}</h2><p>{ar ? article.excerpt : article.excerptEn}</p><button className="text-link" onClick={() => navigate((article.target || 'services') as Parameters<typeof navigate>[0])}>{(ar ? article.ctaLabel : article.ctaLabelEn) ?? ''} ↗</button></article>)}
        {!cmsLoading && cmsArticles.length === 0 && <div className="empty-state">لا توجد مقالات منشورة حالياً.</div>}
      </div>}

      {(page === 'privacy' || page === 'terms' || page === 'licenses' || page === 'refunds') && <div className="legal-document">
        {cmsLoading ? <div className="ad-empty">جارٍ تحميل السياسة…</div> : cmsPage ? <>
          <div className="legal-meta"><span>{ar ? 'آخر مراجعة: ' : 'Last reviewed: '}{parsedContent.lastReviewed || '2026-12-02'}</span><span>{t('ويبورا','WEBORA')}</span></div>
          {(ar ? parsedContent.sectionsAr : parsedContent.sectionsEn)?.map((section: any, index: number) => <section className="legal-section" key={index}><h2>{section.title}</h2>{(section.body ?? []).map((paragraph: string, paragraphIndex: number) => <p key={paragraphIndex}>{paragraph}</p>)}</section>)}
          <div className="legal-contact-note"><strong>{t('للاستفسارات حول هذه السياسة','Questions about this policy')}</strong><p>{t('يمكنك التواصل مع ويبورا عبر قناة واتساب الموضحة في الموقع.','You can contact WEBORA through the WhatsApp channel shown on this website.')}</p><a href="https://wa.me/966503104101">WhatsApp ↗</a></div>
        </> : <div className="empty-state">تعذر تحميل السياسة من قاعدة البيانات.</div>}
      </div>}
    </section>
  )
}
