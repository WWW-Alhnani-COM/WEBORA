import { useEffect, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from '@/lib/utils'

export type ProductHighlightFeature = {
  title: string
  body: string
  x: number
  y: number
}

export type ProductHighlightBlockProps = {
  eyebrow?: string
  title: string
  description?: string
  price: number
  compareAtPrice?: number
  rating?: number
  reviewCount?: number
  image?: string
  features?: ProductHighlightFeature[]
  stats?: { value: string; label: string }[]
  addOn?: { label: string; price: number } | null
  currency?: string
  onAddToCart?: (item: { title: string; total: number; addOn: boolean }) => void | Promise<void>
  theme?: 'dark' | 'light'
  className?: string
  language?: 'ar' | 'en'
  formatPrice?: (amount: number) => string
}

export function ProductHighlightBlock({
  eyebrow,
  title,
  description,
  price,
  compareAtPrice,
  rating,
  reviewCount,
  image,
  features = [],
  stats = [],
  addOn = null,
  currency = 'SAR',
  onAddToCart,
  theme = 'light',
  className,
  language = 'en',
  formatPrice,
}: ProductHighlightBlockProps) {
  const ar = language === 'ar'
  const dark = theme === 'dark'
  const [activeFeature, setActiveFeature] = useState(0)
  const [addOnSelected, setAddOnSelected] = useState(false)
  const [loading, setLoading] = useState(false)
  const [added, setAdded] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const accentStyle = { '--rf-accent': '#8cae43' } as CSSProperties

  useEffect(() => {
    setImageFailed(false)
  }, [image])

  useEffect(() => {
    if (!added) return
    const timer = window.setTimeout(() => setAdded(false), 1800)
    return () => window.clearTimeout(timer)
  }, [added])

  const total = price + (addOn && addOnSelected ? addOn.price : 0)
  const money = (amount: number) => formatPrice?.(amount) ?? `${currency} ${new Intl.NumberFormat(ar ? 'ar-SA' : 'en-US', { maximumFractionDigits: 0 }).format(amount)}`
  const addToCart = async () => {
    if (!onAddToCart || loading) return
    setLoading(true)
    try {
      await onAddToCart({ title, total, addOn: Boolean(addOn && addOnSelected) })
      setAdded(true)
    } finally {
      setLoading(false)
    }
  }

  const surface = dark ? 'bg-[#171a16] text-white' : 'bg-white text-[#20231d]'
  const muted = dark ? 'text-white/60' : 'text-stone-500'
  const border = dark ? 'border-white/15' : 'border-stone-200'

  return (
    <section
      dir={ar ? 'rtl' : 'ltr'}
      lang={language}
      className={cn('rf-product-highlight grid w-full grid-cols-1 overflow-hidden rounded-3xl border shadow-[0_22px_70px_rgba(27,29,25,0.06)] lg:grid-cols-2', border, surface, className)}
      style={accentStyle}
      aria-label={ar ? 'منتج مميز' : 'Featured product'}
    >
      <div className="relative min-h-[300px] overflow-hidden bg-[radial-gradient(circle_at_50%_42%,#f3f5ed_0%,#e8ece1_55%,#dce3d5_100%)] sm:min-h-[430px] lg:min-h-[540px]">
        {image && !imageFailed ? (
          <img src={image} alt={title} onError={() => setImageFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 text-[#71805d]">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 45, repeat: Infinity, ease: 'linear' }}
              className="absolute size-[75%] rounded-full border border-[#a9b49b]/70"
            />
            <div className="relative grid size-36 place-items-center rounded-[34px] bg-[#1b1d19] text-6xl font-semibold tracking-[-0.1em] text-[#c8f169] shadow-[0_25px_65px_rgba(27,29,25,0.18)] sm:size-44">W.</div>
            <span className="relative text-[10px] font-semibold tracking-[0.3em]">WEBORA / FEATURED</span>
          </div>
        )}

        {features.length > 0 && image && !imageFailed && features.map((feature, index) => (
          <button
            key={feature.title}
            type="button"
            onClick={() => setActiveFeature(index)}
            aria-label={ar ? `عرض الميزة: ${feature.title}` : `Show feature: ${feature.title}`}
            aria-pressed={activeFeature === index}
            className={cn('absolute grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-[#1b1d19] text-xs font-semibold text-[#c8f169] shadow-lg transition', activeFeature === index && 'scale-110 ring-4 ring-[#c8f169]/35')}
            style={{ left: `${feature.x}%`, top: `${feature.y}%` }}
          >
            {index + 1}
          </button>
        ))}

        {features[activeFeature] && (
          <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/50 bg-white/90 p-4 text-[#20231d] shadow-xl backdrop-blur-xl sm:inset-x-6 sm:bottom-6 sm:p-5">
            <span className="text-[10px] font-bold tracking-[0.18em] text-[#71805d]">{String(activeFeature + 1).padStart(2, '0')} / {String(features.length).padStart(2, '0')}</span>
            <h3 className="mt-1 text-base font-semibold">{features[activeFeature].title}</h3>
            <p className="mt-1 line-clamp-2 text-xs leading-6 text-stone-600">{features[activeFeature].body}</p>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-col justify-center p-5 sm:p-8 lg:p-10 xl:p-12">
        {eyebrow && <p className={cn('text-[10px] font-bold tracking-[0.2em]', muted)}>{eyebrow}</p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold leading-[1.45] tracking-tight sm:text-3xl">{title}</h2>
          {typeof rating === 'number' && rating > 0 && typeof reviewCount === 'number' && reviewCount > 0 && (
            <span className={cn('shrink-0 text-xs', muted)}><span className="text-amber-500">★★★★★</span> {rating.toFixed(1)} · {reviewCount.toLocaleString(ar ? 'ar-SA' : 'en-US')}</span>
          )}
        </div>

        {description && <p className={cn('mt-4 max-w-xl text-sm leading-8', muted)}>{description}</p>}

        {features.length > 0 && (
          <div className="mt-7 grid gap-2">
            {features.map((feature, index) => (
              <button
                key={feature.title}
                type="button"
                onClick={() => setActiveFeature(index)}
                aria-pressed={activeFeature === index}
                className={cn('flex items-start gap-3 rounded-xl border p-3 text-start transition sm:p-4', border, activeFeature === index ? (dark ? 'bg-white/[0.08]' : 'border-[#c8d5b6] bg-[#f4f7ef]') : 'hover:bg-stone-50/10')}
              >
                <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-[10px] font-bold', activeFeature === index ? 'bg-[#1b1d19] text-[#c8f169]' : (dark ? 'bg-white/10 text-white/70' : 'bg-stone-100 text-stone-600'))}>{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-xs font-semibold">{feature.title}</strong>
                  <span className={cn('mt-1 block text-[11px] leading-5', muted)}>{feature.body}</span>
                </span>
                <span className={cn('pt-1 text-sm', muted)} aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
        )}

        {stats.length > 0 && (
          <div className={cn('mt-7 grid grid-cols-2 gap-3 border-y py-5 sm:grid-cols-3', border)}>
            {stats.map(stat => (
              <div key={stat.label}>
                <strong className="block text-lg font-semibold tabular-nums">{stat.value}</strong>
                <span className={cn('mt-1 block text-[10px]', muted)}>{stat.label}</span>
              </div>
            ))}
          </div>
        )}

        {addOn && (
          <label className={cn('mt-6 flex cursor-pointer items-center gap-3 rounded-xl border p-4', border)}>
            <input type="checkbox" checked={addOnSelected} onChange={event => setAddOnSelected(event.target.checked)} className="size-4 accent-[#6f8b45]" />
            <span className="min-w-0 flex-1 text-xs font-medium">{addOn.label}</span>
            <span className="shrink-0 text-xs font-semibold">+ {money(addOn.price)}</span>
          </label>
        )}

        <div className={cn('mt-7 flex flex-wrap items-end justify-between gap-4 border-t pt-6', border)}>
          <div>
            <span className={cn('block text-[10px]', muted)}>{ar ? 'السعر' : 'Price'}</span>
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <strong className="text-2xl font-semibold tracking-tight tabular-nums">{money(total)}</strong>
              {typeof compareAtPrice === 'number' && compareAtPrice > price && <span className={cn('text-xs line-through', muted)}>{money(compareAtPrice)}</span>}
            </div>
          </div>
          <button
            type="button"
            onClick={addToCart}
            disabled={!onAddToCart || loading}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-3 rounded-xl bg-[#1b1d19] px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#30352b] disabled:cursor-not-allowed disabled:opacity-55 sm:flex-none sm:min-w-48"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={loading ? 'loading' : added ? 'added' : 'idle'} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
                {loading ? (ar ? 'جارٍ الإضافة…' : 'Adding…') : added ? (ar ? 'تمت الإضافة' : 'Added to cart') : (ar ? 'أضف إلى السلة' : 'Add to cart')}
              </motion.span>
            </AnimatePresence>
            <span aria-hidden="true">{added ? '✓' : '↗'}</span>
          </button>
        </div>
      </div>
    </section>
  )
}
