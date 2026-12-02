import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { PageRoute } from '../config/routes'

export type WeboraHeroSlide = {
  id?: string
  eyebrow: string
  title: string
  accent: string
  description: string
  primary: string
  secondary: string
  target: PageRoute
  secondaryTarget: PageRoute
  imageUrl?: string
  imageAlt?: string
  note?: string
}

type WeboraHeroBannerProps = {
  slides: WeboraHeroSlide[]
  ar: boolean
  note: string
  onNavigate: (page: PageRoute) => void
}

export function WeboraHeroBanner({ slides, ar, note, onNavigate }: WeboraHeroBannerProps) {
  const [activeSlide, setActiveSlide] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchStartX = useRef<number | null>(null)
  const reduceMotion = useReducedMotion()
  const slide = slides[activeSlide]

  const move = (direction: number) => {
    setActiveSlide(current => (current + direction + slides.length) % slides.length)
  }

  useEffect(() => {
    if (paused || reduceMotion || slides.length < 2) return
    const timer = window.setInterval(() => move(1), 7000)
    return () => window.clearInterval(timer)
  }, [paused, reduceMotion, slides.length])

  if (!slide) return null

  return (
    <section
      id="home"
      dir={ar ? 'rtl' : 'ltr'}
      lang={ar ? 'ar' : 'en'}
      aria-roledescription="carousel"
      aria-label={ar ? 'بنر ويبورا الرئيسي' : 'WEBORA featured banner'}
      className="relative isolate mx-auto w-full max-w-[1320px] overflow-hidden rounded-none bg-[#171d17] text-white sm:rounded-[28px] lg:rounded-[36px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false)
      }}
      onTouchStart={event => { touchStartX.current = event.touches[0]?.clientX ?? null }}
      onTouchEnd={event => {
        if (touchStartX.current === null) return
        const distance = event.changedTouches[0].clientX - touchStartX.current
        if (Math.abs(distance) > 45) move(distance < 0 ? 1 : -1)
        touchStartX.current = null
      }}
      onKeyDown={event => {
        if (event.key === 'ArrowRight') move(ar ? -1 : 1)
        if (event.key === 'ArrowLeft') move(ar ? 1 : -1)
      }}
      tabIndex={0}
    >
      <div className="pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" style={{ backgroundImage: 'linear-gradient(rgba(222,236,204,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(222,236,204,.06) 1px, transparent 1px)', backgroundSize: '48px 48px', maskImage: 'linear-gradient(to bottom, black, transparent 88%)' }} />
      <div className="pointer-events-none absolute -end-28 -top-36 size-[440px] rounded-full border border-[#c8f169]/10 sm:size-[560px]" aria-hidden="true" />
      <div className="pointer-events-none absolute -end-12 -top-20 size-[330px] rounded-full border border-[#c8f169]/10 sm:size-[430px]" aria-hidden="true" />

      <div className="relative grid min-h-[600px] grid-cols-1 items-center gap-2 px-6 py-14 sm:px-10 sm:py-16 lg:min-h-[580px] lg:grid-cols-[1.05fr_.95fr] lg:gap-5 lg:px-[7%] lg:py-14">
        <div className="relative z-10 flex min-w-0 flex-col items-start">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeSlide}
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.38, ease: 'easeOut' }}
              className="w-full"
            >
              <div className="mb-6 inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/[0.045] px-4 py-2 text-[11px] font-medium text-[#dce4d1]">
                <span className="size-1.5 rounded-full bg-[#c8f169] shadow-[0_0_14px_rgba(200,241,105,.8)]" />
                {slide.eyebrow}
              </div>

              <h1 className="max-w-[720px] text-[clamp(2.55rem,5.4vw,4.65rem)] font-semibold leading-[1.22] tracking-[-0.055em]">
                {slide.title}
                <span className="mt-1 block bg-gradient-to-l from-[#d8f59b] via-[#c8f169] to-[#91a96a] bg-clip-text text-transparent">{slide.accent}</span>
              </h1>

              <p className="mt-6 max-w-[560px] text-sm leading-[2.1] text-[#bdc5b7] sm:text-[15px]">
                {slide.description}
              </p>

              <div className="mt-8 flex w-full flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate(slide.target)}
                  className="inline-flex min-h-12 items-center justify-center gap-4 rounded-xl bg-[#c8f169] px-5 py-3 text-sm font-bold text-[#1b2117] shadow-[0_10px_30px_rgba(200,241,105,.13)] transition hover:-translate-y-0.5 hover:bg-[#d6f58e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c8f169]"
                >
                  {slide.primary}<span aria-hidden="true">↗</span>
                </button>
                {slide.secondary && (
                  <button
                    type="button"
                    onClick={() => onNavigate(slide.secondaryTarget)}
                    className="inline-flex min-h-12 items-center justify-center gap-3 rounded-xl border border-white/20 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/[0.09] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  >
                    {slide.secondary}
                  </button>
                )}
              </div>

              <div className="mt-12 flex items-center gap-3 text-[10px] text-[#a7b19c] sm:mt-14">
                <span className="h-px w-9 bg-[#c8f169]/60" />
                {slide.note || note}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="relative mx-auto mt-8 flex h-[320px] w-full max-w-[500px] items-center justify-center overflow-hidden rounded-[30px] sm:h-[390px] lg:mt-0 lg:h-[450px]">
          {slide.imageUrl && (
            <>
              <img
                src={slide.imageUrl}
                alt={slide.imageAlt ?? ''}
                aria-hidden={!slide.imageAlt}
                className="absolute inset-0 h-full w-full object-cover opacity-45"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#171d17]/90 via-[#171d17]/35 to-[#171d17]/45" aria-hidden="true" />
            </>
          )}
          <motion.div
            aria-hidden="true"
            className="absolute size-[250px] rounded-full border border-[#c8f169]/20 sm:size-[330px]"
            animate={reduceMotion ? undefined : { rotate: 360 }}
            transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
          />
          <motion.div
            aria-hidden="true"
            className="absolute h-[290px] w-[205px] rotate-[38deg] rounded-[50%] border border-dashed border-white/15 sm:h-[390px] sm:w-[275px]"
            animate={reduceMotion ? undefined : { rotate: -322 }}
            transition={{ duration: 58, repeat: Infinity, ease: 'linear' }}
          />
          <div className="absolute size-[190px] rounded-full bg-[#c8f169]/10 blur-[55px] sm:size-[250px]" aria-hidden="true" />

          <motion.div
            className="relative z-10 flex size-[180px] flex-col items-center justify-center rounded-[42px] border border-white/15 bg-gradient-to-br from-[#353d30] to-[#20261e] shadow-[0_30px_85px_rgba(0,0,0,.42)] sm:size-[220px] sm:rounded-[52px]"
            animate={reduceMotion ? undefined : { y: [0, -9, 0], rotate: [0, 1.5, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          >
            <span className="text-[100px] font-bold leading-none tracking-[-0.13em] text-[#d6f58e] sm:text-[126px]">W</span>
            <span className="mt-1 font-[Inter,sans-serif] text-[10px] font-bold tracking-[.42em] text-[#e0e9d5]">WEBORA</span>
          </motion.div>

          <div className="absolute start-0 top-[14%] rounded-xl border border-white/10 bg-[#222a21]/90 px-3 py-2.5 shadow-2xl backdrop-blur sm:start-2">
            <span className="block font-[Inter,sans-serif] text-[8px] tracking-[.2em] text-[#aebba3]">01 / DIGITAL</span>
            <strong className="mt-1 block text-[10px] font-semibold text-white">{ar ? 'تصميم وتجربة' : 'Design & experience'}</strong>
          </div>
          <div className="absolute end-0 top-[30%] rounded-xl border border-white/10 bg-[#222a21]/90 px-3 py-2.5 shadow-2xl backdrop-blur sm:end-1">
            <span className="block font-[Inter,sans-serif] text-[8px] tracking-[.2em] text-[#aebba3]">02 / BUILD</span>
            <strong className="mt-1 block text-[10px] font-semibold text-white">{ar ? 'تطوير مخصص' : 'Custom development'}</strong>
          </div>
          <div className="absolute bottom-[9%] start-[10%] rounded-xl border border-white/10 bg-[#222a21]/90 px-3 py-2.5 shadow-2xl backdrop-blur">
            <span className="block font-[Inter,sans-serif] text-[8px] tracking-[.2em] text-[#aebba3]">03 / GROW</span>
            <strong className="mt-1 block text-[10px] font-semibold text-white">{ar ? 'نمو رقمي' : 'Digital growth'}</strong>
          </div>

          <span className="absolute end-[12%] bottom-[12%] size-2 rounded-full bg-[#c8f169] shadow-[0_0_18px_5px_rgba(200,241,105,.35)]" aria-hidden="true" />
          <span className="absolute start-[18%] bottom-[29%] text-lg text-[#c8f169]/80" aria-hidden="true">+</span>
        </div>

        <div className="relative z-10 col-span-1 mt-3 flex items-center justify-between border-t border-white/10 pt-5 lg:col-span-2 lg:mt-[-8px]">
          <div role="tablist" aria-label={ar ? 'اختر شريحة البنر' : 'Choose banner slide'} className="flex items-center gap-2">
            {slides.map((item, index) => (
              <button
                key={item.id ?? item.eyebrow}
                type="button"
                role="tab"
                aria-selected={activeSlide === index}
                aria-label={ar ? `الشريحة ${index + 1}` : `Slide ${index + 1}`}
                onClick={() => setActiveSlide(index)}
                className={`h-1.5 rounded-full transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c8f169] ${activeSlide === index ? 'w-9 bg-[#c8f169]' : 'w-2 bg-white/30 hover:bg-white/60'}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-[10px] tracking-[.18em] text-[#aeb8a4] sm:inline">{String(activeSlide + 1).padStart(2, '0')} <span className="mx-1 text-white/30">/</span> {String(slides.length).padStart(2, '0')}</span>
            <button type="button" onClick={() => move(ar ? 1 : -1)} aria-label={ar ? 'الشريحة السابقة' : 'Previous slide'} className="grid size-9 place-items-center rounded-full border border-white/15 text-base text-white transition hover:border-[#c8f169]/70 hover:text-[#c8f169]">‹</button>
            <button type="button" onClick={() => move(ar ? -1 : 1)} aria-label={ar ? 'الشريحة التالية' : 'Next slide'} className="grid size-9 place-items-center rounded-full border border-white/15 text-base text-white transition hover:border-[#c8f169]/70 hover:text-[#c8f169]">›</button>
          </div>
        </div>
      </div>
    </section>
  )
}
