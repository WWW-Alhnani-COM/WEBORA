import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { CSSProperties } from 'react'
import type { PageRoute } from '../config/routes'
import { resolveApiAssetUrl } from '../lib/api/client'

export type WeboraHeroSlide = {
  id?: string; eyebrow: string; title: string; accent: string; description: string
  primary: string; secondary: string; target: PageRoute; secondaryTarget: PageRoute
  imageUrl?: string; mobileImageUrl?: string; imageAlt?: string; note?: string
  placement?: 'top' | 'hero' | 'inline' | 'inline-after-catalog' | 'inline-before-categories' | 'inline-before-hosting'; desktopAspectRatio?: string; mobileAspectRatio?: string
  desktopHeight?: number; mobileHeight?: number; containerWidth?: 'contained' | 'full'
  marginTop?: number; marginBottom?: number; borderRadius?: number
  contentAlignment?: 'start' | 'center' | 'end'; imageFit?: 'cover' | 'contain'; imagePosition?: string
  showArrows?: boolean; showDots?: boolean; autoPlay?: boolean; autoPlaySeconds?: number
}
type Props = { slides: WeboraHeroSlide[]; ar: boolean; note: string; onNavigate: (page: PageRoute) => void; placement?: 'top' | 'hero' | 'inline' }
function ratioClass(value?: string) {
  if (value === '3:1') return 'banner-ratio-3-1'
  if (value === '8:1') return 'banner-ratio-8-1'
  if (value === '3:4') return 'banner-ratio-3-4'
  if (value === '9:16') return 'banner-ratio-9-16'
  if (value === 'custom') return 'banner-ratio-custom'
  return 'banner-ratio-16-9'
}
export function WeboraHeroBanner({ slides, ar, note, onNavigate, placement = 'hero' }: Props) {
  const [activeSlide, setActiveSlide] = useState(0)
  const [hoverPaused, setHoverPaused] = useState(false)
  const [manualPaused, setManualPaused] = useState(false)
  const paused = hoverPaused || manualPaused
  const touchStartX = useRef<number | null>(null)
  const reduceMotion = useReducedMotion()
  const slide = slides[activeSlide]
  const settings = slide ?? slides[0]
  const move = (direction: number) => setActiveSlide(current => (current + direction + slides.length) % slides.length)
  useEffect(() => {
    if (paused || reduceMotion || settings?.autoPlay === false || slides.length < 2) return
    const timer = window.setInterval(() => move(1), Math.max(3, settings?.autoPlaySeconds || 7) * 1000)
    return () => window.clearInterval(timer)
  }, [paused, reduceMotion, slides.length, settings?.autoPlay, settings?.autoPlaySeconds])
  if (!slide || !settings) return null
  const style = {
    '--banner-radius': (settings.borderRadius ?? 26) + 'px',
    '--banner-margin-top': (settings.marginTop ?? (placement === 'top' ? 16 : 28)) + 'px',
    '--banner-margin-bottom': (settings.marginBottom ?? 32) + 'px',
    '--banner-height-desktop': (settings.desktopHeight || (placement === 'top' ? 150 : 560)) + 'px',
    '--banner-height-mobile': (settings.mobileHeight || (placement === 'top' ? 110 : 420)) + 'px',
    '--banner-image-fit': settings.imageFit || 'cover',
    '--banner-image-position': settings.imagePosition || 'center',
  } as CSSProperties
  const contained = settings.containerWidth !== 'full'
  return <section dir={ar ? 'rtl' : 'ltr'} lang={ar ? 'ar' : 'en'} aria-roledescription='carousel'
    aria-label={placement === 'top' ? (ar ? 'بنرات ترويجية علوية' : 'Top promotional banners') : placement === 'inline' ? (ar ? 'بنرات بين الأقسام' : 'Inline promotional banners') : (ar ? 'بنر ويبورا الرئيسي' : 'WEBORA featured banner')}
    className={'webora-banner-placement ' + (contained ? 'webora-banner-contained ' : 'webora-banner-full ') + 'webora-banner-' + placement}
    style={style} onMouseEnter={() => setHoverPaused(true)} onMouseLeave={() => setHoverPaused(false)}
    onFocusCapture={() => setHoverPaused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHoverPaused(false) }}
    onTouchStart={event => { touchStartX.current = event.touches[0]?.clientX ?? null }}
    onTouchEnd={event => { if (touchStartX.current === null) return; const distance = event.changedTouches[0].clientX - touchStartX.current; if (Math.abs(distance) > 45) move(distance < 0 ? 1 : -1); touchStartX.current = null }}
    onKeyDown={event => { if (event.key === 'ArrowRight') move(ar ? -1 : 1); if (event.key === 'ArrowLeft') move(ar ? 1 : -1) }} tabIndex={0}>
    <div className={'webora-banner-frame ' + ratioClass(settings.desktopAspectRatio)} data-mobile-ratio={ratioClass(settings.mobileAspectRatio)} style={{ borderRadius: 'var(--banner-radius)' }}>
      <AnimatePresence mode='wait' initial={false}><motion.article key={slide.id ?? activeSlide} className='webora-banner-slide'
        initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? undefined : { opacity: 0 }} transition={{ duration: 0.35 }}>
        {(slide.imageUrl || slide.mobileImageUrl) && <picture className='webora-banner-picture'>{slide.mobileImageUrl && <source media='(max-width: 640px)' srcSet={resolveApiAssetUrl(slide.mobileImageUrl)} />}<img src={resolveApiAssetUrl(slide.imageUrl || slide.mobileImageUrl)} alt={slide.imageAlt || ''} className='webora-banner-image' /></picture>}
        <div className='webora-banner-overlay' aria-hidden='true' />
        <div className={'webora-banner-copy webora-banner-align-' + (settings.contentAlignment || 'start')}>
          {slide.eyebrow && <span className='webora-banner-eyebrow'>{slide.eyebrow}</span>}
          <h2>{slide.title}<span>{slide.accent}</span></h2>{slide.description && <p>{slide.description}</p>}
          <div className='webora-banner-actions'>{slide.primary && <button type='button' onClick={() => onNavigate(slide.target)}>{slide.primary}<span aria-hidden='true'>↗</span></button>}{slide.secondary && <button type='button' className='webora-banner-secondary' onClick={() => onNavigate(slide.secondaryTarget)}>{slide.secondary}</button>}</div>
          {(slide.note || note) && <small className='webora-banner-note'>{slide.note || note}</small>}
        </div>
      </motion.article></AnimatePresence>
      {slides.length > 1 && settings.showArrows !== false && <><button type='button' className='webora-banner-arrow webora-banner-prev' onClick={() => move(-1)} aria-label={ar ? 'الشريحة السابقة' : 'Previous slide'}>‹</button><button type='button' className='webora-banner-arrow webora-banner-next' onClick={() => move(1)} aria-label={ar ? 'الشريحة التالية' : 'Next slide'}>›</button></>}
      {slides.length > 1 && settings.showDots !== false && <div className='webora-banner-dots' role='group' aria-label={ar ? 'اختيار الشريحة' : 'Choose slide'}>{slides.map((item, index) => <button key={item.id ?? index} type='button' aria-label={(ar ? 'الشريحة ' : 'Slide ') + (index + 1)} aria-current={activeSlide === index ? 'true' : undefined} className={activeSlide === index ? 'is-active' : ''} onClick={() => setActiveSlide(index)} />)}</div>}
      {slides.length > 1 && settings.autoPlay !== false && !reduceMotion && <button type='button' className='webora-banner-pause' onClick={() => setManualPaused(value => !value)} aria-label={manualPaused ? (ar ? 'استئناف التمرير التلقائي' : 'Resume autoplay') : (ar ? 'إيقاف التمرير التلقائي' : 'Pause autoplay')}>{manualPaused ? '▶' : 'Ⅱ'}</button>}
    </div></section>
}