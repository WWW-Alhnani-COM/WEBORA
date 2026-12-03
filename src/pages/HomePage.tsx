import { useEffect, useMemo, useState } from 'react'
import { useStorefront } from '../state/StorefrontContext'
import { TemplateCard } from '../components/catalog/TemplateCard'
import { WeboraHeroBanner, type WeboraHeroSlide } from '../components/WeboraHeroBanner'
import { api, getApiBaseUrl } from '../lib/api'
import type { PageRoute } from '../config/routes'

type HomeContent = Record<string, string>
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

const pageTargets = new Set<PageRoute>(['home', 'templates', 'services', 'hosting', 'about', 'contact', 'faq', 'blog'])

function safeTarget(value: string | undefined, fallback: PageRoute): PageRoute {
  return value && pageTargets.has(value as PageRoute) ? value as PageRoute : fallback
}

export function HomePage() {
  const { page, ar, t, navigate, templates, services, categories, setCategory } = useStorefront()
  const [remoteBanners, setRemoteBanners] = useState<BannerRecord[] | null>(null)
  const [homeContent, setHomeContent] = useState<HomeContent>({})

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

  useEffect(() => {
    if (page !== 'home' || !getApiBaseUrl()) return
    let active = true
    api.get<{ data: { content?: string } }>('/api/v1/content/pages/home')
      .then(response => {
        if (!active) return
        try { setHomeContent(JSON.parse(response.data.data.content ?? '{}') as HomeContent) }
        catch { setHomeContent({}) }
      })
      .catch(() => { if (active) setHomeContent({}) })
    return () => { active = false }
  }, [page])

  const slides = useMemo<WeboraHeroSlide[]>(() => {
    const source = remoteBanners ?? []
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
  const fallbackNote = ar ? homeContent.bannerNote ?? '' : homeContent.bannerNoteEn ?? ''

  return (
    page === 'home' && <>
      {topBanners.length > 0 && <WeboraHeroBanner slides={topBanners} ar={ar} note={fallbackNote} onNavigate={navigate} placement='top' />}
      {heroBanners.length > 0 && <WeboraHeroBanner slides={heroBanners} ar={ar} note={fallbackNote} onNavigate={navigate} placement='hero' />}
      <section className="section-wrap home-catalog"><div className="section-heading"><div><div className="eyebrow"><span />{(ar ? homeContent.catalogEyebrow : homeContent.catalogEyebrowEn) ?? ''}</div><h2>{(ar ? homeContent.catalogHeading : homeContent.catalogHeadingEn) ?? ''}</h2></div><button className="text-link" onClick={() => navigate('templates')}>{(ar ? homeContent.catalogLink : homeContent.catalogLinkEn) ?? ''} ↗</button></div><div className="product-grid">{templates.slice(0,3).map(item => <TemplateCard key={item.id} item={item} />)}</div></section>
      {inlineAfterCatalog.length > 0 && <WeboraHeroBanner slides={inlineAfterCatalog} ar={ar} note={fallbackNote} onNavigate={navigate} placement='inline' />}
      <section className="section-wrap home-services"><div className="section-heading"><div><div className="eyebrow"><span />{(ar ? homeContent.servicesEyebrow : homeContent.servicesEyebrowEn) ?? ''}</div><h2>{(ar ? homeContent.servicesHeading : homeContent.servicesHeadingEn) ?? ''}</h2></div><button className="text-link" onClick={() => navigate('services')}>{(ar ? homeContent.servicesLink : homeContent.servicesLinkEn) ?? ''} ↗</button></div><div className="service-grid">{services.slice(0,3).map(service => <article className="service-card" key={service.id}><span className="service-number">0{services.indexOf(service)+1}</span><h3>{ar ? service.title : service.en}</h3><p>{ar ? service.desc : service.enDesc}</p><button onClick={() => navigate('services')}>{t('اطلب الخدمة','Request service')} ↗</button></article>)}</div></section>
      {inlineBeforeCategories.length > 0 && <WeboraHeroBanner slides={inlineBeforeCategories} ar={ar} note={fallbackNote} onNavigate={navigate} placement='inline' />}
      <section className="section-wrap category-discovery"><div className="section-heading"><div><div className="eyebrow"><span />{(ar ? homeContent.categoriesEyebrow : homeContent.categoriesEyebrowEn) ?? ''}</div><h2>{(ar ? homeContent.categoriesHeading : homeContent.categoriesHeadingEn) ?? ''}</h2></div><button className="text-link" onClick={() => navigate('templates')}>{(ar ? homeContent.categoriesLink : homeContent.categoriesLinkEn) ?? ''} ↗</button></div><div className="category-discovery-grid">{categories.filter(item => item !== 'الكل').slice(0,6).map((item,index) => <button key={item} onClick={() => { setCategory(item); navigate('templates') }}><span>0{index+1}</span><strong>{ar ? item : templates.find(template => template.category === item)?.categoryEn}</strong><i>↗</i></button>)}</div></section>
      {inlineBeforeHosting.length > 0 && <WeboraHeroBanner slides={inlineBeforeHosting} ar={ar} note={fallbackNote} onNavigate={navigate} placement='inline' />}
      <section className="home-hosting"><div><div className="eyebrow"><span />{(ar ? homeContent.hostingEyebrow : homeContent.hostingEyebrowEn) ?? ''}</div><h2>{(ar ? homeContent.hostingHeading : homeContent.hostingHeadingEn) ?? ''}</h2><p>{(ar ? homeContent.hostingDescription : homeContent.hostingDescriptionEn) ?? ''}</p><button className="button button-white" onClick={() => navigate('hosting')}>{(ar ? homeContent.hostingCta : homeContent.hostingCtaEn) ?? ''} ↗</button></div><div className="hosting-orbit">W.</div></section>
    </>
  )
}
