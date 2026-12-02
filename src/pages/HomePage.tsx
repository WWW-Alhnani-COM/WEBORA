import { useEffect, useMemo, useState } from 'react'
import { useStorefront } from '../state/StorefrontContext'
import { TemplateCard } from '../components/catalog/TemplateCard'
import { WeboraHeroBanner, type WeboraHeroSlide } from '../components/WeboraHeroBanner'
import { api, getApiBaseUrl } from '../lib/api'
import type { PageRoute } from '../config/routes'

type BannerRecord = {
  id: string
  eyebrow?: string
  eyebrowEn?: string
  title: string
  titleEn?: string
  accent: string
  accentEn?: string
  description?: string
  descriptionEn?: string
  primaryLabel: string
  primaryLabelEn?: string
  primaryTarget: string
  secondaryLabel?: string
  secondaryLabelEn?: string
  secondaryTarget?: string
  note?: string
  noteEn?: string
  imageUrl?: string
  imageAlt?: string
  imageAltEn?: string
  position?: number
  placement?: 'top' | 'hero' | 'inline' | 'inline-after-catalog' | 'inline-before-categories' | 'inline-before-hosting'
  desktopAspectRatio?: string
  mobileAspectRatio?: string
  desktopHeight?: number
  mobileHeight?: number
  containerWidth?: 'contained' | 'full'
  marginTop?: number
  marginBottom?: number
  borderRadius?: number
  contentAlignment?: 'start' | 'center' | 'end'
  imageFit?: 'cover' | 'contain'
  imagePosition?: string
  mobileImageUrl?: string
  showArrows?: boolean
  showDots?: boolean
  autoPlay?: boolean
  autoPlaySeconds?: number
}

const fallbackBanners: BannerRecord[] = [
  {
    id: 'legacy-templates',
    eyebrow: 'مساحتك الرقمية تبدأ من هنا',
    eyebrowEn: 'Your digital space starts here',
    title: 'كل ما يحتاجه مشروعك،',
    titleEn: 'Everything your business needs,',
    accent: 'في عالم رقمي واحد.',
    accentEn: 'in one digital world.',
    description: 'قوالب مواقع احترافية، تطوير مخصص، واستضافة موثوقة. أدوات رقمية تساعد أفكارك على النمو بثقة.',
    descriptionEn: 'Professional website templates, custom development, and dependable hosting for your growing business.',
    primaryLabel: 'استكشف القوالب',
    primaryLabelEn: 'Explore templates',
    primaryTarget: 'templates',
    secondaryLabel: 'اطلب خدمة مخصصة',
    secondaryLabelEn: 'Request a service',
    secondaryTarget: 'services',
    note: 'تصميم متقن. تجربة أبسط. نتائج أوضح.',
    noteEn: 'Thoughtful design. Simpler experiences. Clearer results.',
    position: 1, placement: 'hero', desktopAspectRatio: '16:9', mobileAspectRatio: '3:4',
  },
  {
    id: 'legacy-services',
    eyebrow: 'حلول رقمية تنمو معك',
    eyebrowEn: 'Digital solutions that grow with you',
    title: 'حوّل فكرتك إلى',
    titleEn: 'Turn your idea into',
    accent: 'تجربة رقمية متكاملة.',
    accentEn: 'a complete digital experience.',
    description: 'من تصميم المواقع إلى تطوير المنصات والحلول المخصصة، نبني تجربة تناسب أهداف أعمالك.',
    descriptionEn: 'From websites to platforms and tailored solutions, we build digital experiences around your business goals.',
    primaryLabel: 'اكتشف خدماتنا',
    primaryLabelEn: 'Explore services',
    primaryTarget: 'services',
    secondaryLabel: 'تحدث مع فريقنا',
    secondaryLabelEn: 'Talk to our team',
    secondaryTarget: 'contact',
    note: 'تصميم متقن. تجربة أبسط. نتائج أوضح.',
    noteEn: 'Thoughtful design. Simpler experiences. Clearer results.',
    position: 2, placement: 'hero', desktopAspectRatio: '16:9', mobileAspectRatio: '3:4',
  },
  {
    id: 'legacy-hosting',
    eyebrow: 'استضافة تدعم طموحك',
    eyebrowEn: 'Hosting for your ambitions',
    title: 'أطلق حضورك',
    titleEn: 'Launch your online',
    accent: 'الرقمي بثقة.',
    accentEn: 'presence with confidence.',
    description: 'خطط استضافة واضحة وخيارات مرنة تساعد موقعك على الانطلاق والاستمرار.',
    descriptionEn: 'Flexible hosting plans designed to help your website launch and scale.',
    primaryLabel: 'استكشف الاستضافة',
    primaryLabelEn: 'Explore hosting',
    primaryTarget: 'hosting',
    secondaryLabel: 'تواصل معنا',
    secondaryLabelEn: 'Contact us',
    secondaryTarget: 'contact',
    note: 'تصميم متقن. تجربة أبسط. نتائج أوضح.',
    noteEn: 'Thoughtful design. Simpler experiences. Clearer results.',
    position: 3, placement: 'hero', desktopAspectRatio: '16:9', mobileAspectRatio: '3:4',
  },
]

const pageTargets = new Set<PageRoute>(['home', 'templates', 'services', 'hosting', 'about', 'contact', 'faq', 'blog'])

function safeTarget(value: string | undefined, fallback: PageRoute): PageRoute {
  return value && pageTargets.has(value as PageRoute) ? value as PageRoute : fallback
}

export function HomePage() {
  const { page, ar, t, navigate, templates, services, categories, setCategory } = useStorefront()
  const [remoteBanners, setRemoteBanners] = useState<BannerRecord[] | null>(null)

  useEffect(() => {
    if (page !== 'home' || !getApiBaseUrl()) return
    let active = true
    void api.get<{ data: BannerRecord[] }>('/api/v1/content/banners')
      .then(response => {
        if (active) setRemoteBanners(Array.isArray(response.data.data) ? response.data.data : [])
      })
      .catch(() => {
        if (active) setRemoteBanners(null)
      })
    return () => { active = false }
  }, [page])

  const slides = useMemo<WeboraHeroSlide[]>(() => {
    const source = remoteBanners ?? fallbackBanners
    return source.map(banner => ({
      id: banner.id,
      eyebrow: (ar ? banner.eyebrow : banner.eyebrowEn) || banner.eyebrow || '',
      title: (ar ? banner.title : banner.titleEn) || banner.title,
      accent: (ar ? banner.accent : banner.accentEn) || banner.accent,
      description: (ar ? banner.description : banner.descriptionEn) || banner.description || '',
      primary: (ar ? banner.primaryLabel : banner.primaryLabelEn) || banner.primaryLabel,
      secondary: (ar ? banner.secondaryLabel : banner.secondaryLabelEn) || banner.secondaryLabel || '',
      target: safeTarget(banner.primaryTarget, 'templates'),
      secondaryTarget: safeTarget(banner.secondaryTarget, 'contact'),
      imageUrl: banner.imageUrl,
      imageAlt: (ar ? banner.imageAlt : banner.imageAltEn) || banner.title,
      note: (ar ? banner.note : banner.noteEn) || banner.note || '',
      placement: banner.placement || 'hero', desktopAspectRatio: banner.desktopAspectRatio || '16:9', mobileAspectRatio: banner.mobileAspectRatio || '3:4',
      desktopHeight: banner.desktopHeight, mobileHeight: banner.mobileHeight, containerWidth: banner.containerWidth || 'contained',
      marginTop: banner.marginTop, marginBottom: banner.marginBottom, borderRadius: banner.borderRadius,
      contentAlignment: banner.contentAlignment || 'start', imageFit: banner.imageFit || 'cover', imagePosition: banner.imagePosition || 'center',
      mobileImageUrl: banner.mobileImageUrl, showArrows: banner.showArrows !== false, showDots: banner.showDots !== false,
      autoPlay: banner.autoPlay !== false, autoPlaySeconds: banner.autoPlaySeconds || 7,
    }))
  }, [ar, remoteBanners])

  const topBanners = slides.filter(slide => slide.placement === 'top')
  const heroBanners = slides.filter(slide => !slide.placement || slide.placement === 'hero')
  const inlineAfterCatalog = slides.filter(slide => !slide.placement || slide.placement === 'inline' || slide.placement === 'inline-after-catalog')
  const inlineBeforeCategories = slides.filter(slide => slide.placement === 'inline-before-categories')
  const inlineBeforeHosting = slides.filter(slide => slide.placement === 'inline-before-hosting')
  const fallbackNote = t('تصميم متقن. تجربة أبسط. نتائج أوضح.','Thoughtful design. Simpler experiences. Clearer results.')

  return (
    page === 'home' && <>
      {topBanners.length > 0 && <WeboraHeroBanner slides={topBanners} ar={ar} note={fallbackNote} onNavigate={navigate} placement='top' />}
      {heroBanners.length > 0 && <WeboraHeroBanner slides={heroBanners} ar={ar} note={fallbackNote} onNavigate={navigate} placement='hero' />}
      <section className="section-wrap home-catalog"><div className="section-heading"><div><div className="eyebrow"><span />{t('قوالب مختارة','CURATED TEMPLATES')}</div><h2>{t('ابدأ مشروعك من أساس جاهز','A head start for your next project')}</h2></div><button className="text-link" onClick={() => navigate('templates')}>{t('عرض جميع القوالب','Browse all templates')} ↗</button></div><div className="product-grid">{templates.slice(0,3).map(item => <TemplateCard key={item.id} item={item} />)}</div></section>
      {inlineAfterCatalog.length > 0 && <WeboraHeroBanner slides={inlineAfterCatalog} ar={ar} note={fallbackNote} onNavigate={navigate} placement='inline' />}
      <section className="section-wrap home-services"><div className="section-heading"><div><div className="eyebrow"><span />{t('خدماتنا','OUR SERVICES')}</div><h2>{t('من الفكرة إلى الإطلاق','From idea to launch')}</h2></div><button className="text-link" onClick={() => navigate('services')}>{t('كل الخدمات','All services')} ↗</button></div><div className="service-grid">{services.slice(0,3).map(service => <article className="service-card" key={service.id}><span className="service-number">0{services.indexOf(service)+1}</span><h3>{ar ? service.title : service.en}</h3><p>{ar ? service.desc : service.enDesc}</p><button onClick={() => navigate('services')}>{t('اطلب الخدمة','Request service')} ↗</button></article>)}</div></section>
      {inlineBeforeCategories.length > 0 && <WeboraHeroBanner slides={inlineBeforeCategories} ar={ar} note={fallbackNote} onNavigate={navigate} placement='inline' />}
      <section className="section-wrap category-discovery"><div className="section-heading"><div><div className="eyebrow"><span />{t('تصفح حسب المجال','BROWSE BY INDUSTRY')}</div><h2>{t('قوالب لمجالات متنوعة','Templates for different industries')}</h2></div><button className="text-link" onClick={() => navigate('templates')}>{t('كل التصنيفات','All categories')} ↗</button></div><div className="category-discovery-grid">{categories.filter(item => item !== 'الكل').slice(0,6).map((item,index) => <button key={item} onClick={() => { setCategory(item); navigate('templates') }}><span>0{index+1}</span><strong>{ar ? item : templates.find(template => template.category === item)?.categoryEn}</strong><i>↗</i></button>)}</div></section>
      {inlineBeforeHosting.length > 0 && <WeboraHeroBanner slides={inlineBeforeHosting} ar={ar} note={fallbackNote} onNavigate={navigate} placement='inline' />}
      <section className="home-hosting"><div><div className="eyebrow"><span />{t('استضافة تناسب نموك','HOSTING THAT SCALES')}</div><h2>{t('بنية موثوقة لحضورك الرقمي.','Reliable infrastructure for your online presence.')}</h2><p>{t('اختر باقة استضافة واضحة، وابدأ بتجهيز موقعك.','Choose a straightforward hosting plan and get your website ready.')}</p><button className="button button-white" onClick={() => navigate('hosting')}>{t('استكشف الباقات','Explore plans')} ↗</button></div><div className="hosting-orbit">W.</div></section>
    </>
  )
}
