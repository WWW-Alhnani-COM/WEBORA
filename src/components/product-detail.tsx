import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from '@/lib/utils'

export type ProductDetailSelection = {
  color?: string
  size?: string
  quantity: number
}

type ProductTab = 'description' | 'specs' | 'reviews'

export type ProductDetailProps = {
  breadcrumb?: string[]
  title: string
  rating?: number
  reviewCount?: number
  price: string
  compareAtPrice?: string
  description?: string
  longDescription?: string
  reviewsBody?: string
  gallery?: { src: string; alt?: string }[]
  colors?: { name: string; color: string }[]
  sizes?: string[]
  specs?: { label: string; value: string }[]
  defaultColorIndex?: number
  defaultSizeIndex?: number
  defaultTab?: ProductTab
  buttonLabel?: string
  badge?: string
  onAddToCart?: (selection: ProductDetailSelection) => void
  theme?: 'dark' | 'light'
  accentColor?: string
  className?: string
  language?: 'ar' | 'en'
}

export function ProductDetail({
  breadcrumb = [],
  title,
  rating,
  reviewCount,
  price,
  compareAtPrice,
  description,
  longDescription,
  reviewsBody,
  gallery = [],
  colors = [],
  sizes = [],
  specs = [],
  defaultColorIndex = 0,
  defaultSizeIndex = 0,
  defaultTab,
  buttonLabel,
  badge,
  onAddToCart,
  theme = 'light',
  accentColor = '#8cae43',
  className,
  language = 'en',
}: ProductDetailProps) {
  const ar = language === 'ar'
  const dark = theme === 'dark'
  const [activeImage, setActiveImage] = useState(0)
  const [colorIndex, setColorIndex] = useState(defaultColorIndex)
  const [sizeIndex, setSizeIndex] = useState(defaultSizeIndex)
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)

  const availableTabs = useMemo(() => {
    const result: { id: ProductTab; label: string }[] = []
    if (longDescription || description) result.push({ id: 'description', label: ar ? 'الوصف' : 'Description' })
    if (specs.length > 0) result.push({ id: 'specs', label: ar ? 'المواصفات' : 'Specs' })
    if (reviewsBody) result.push({ id: 'reviews', label: ar ? 'التقييمات' : 'Reviews' })
    return result
  }, [ar, description, longDescription, reviewsBody, specs.length])

  const initialTab = defaultTab && availableTabs.some(tab => tab.id === defaultTab)
    ? defaultTab
    : availableTabs[0]?.id ?? 'description'
  const [activeTab, setActiveTab] = useState<ProductTab>(initialTab)

  useEffect(() => {
    if (!availableTabs.some(tab => tab.id === activeTab)) {
      setActiveTab(availableTabs[0]?.id ?? 'description')
    }
  }, [activeTab, availableTabs])

  useEffect(() => {
    if (!added) return
    const timer = window.setTimeout(() => setAdded(false), 1800)
    return () => window.clearTimeout(timer)
  }, [added])

  useEffect(() => {
    setImageFailed(false)
    setActiveImage(0)
  }, [gallery])

  const activeColor = colors[colorIndex]
  const activeSize = sizes[sizeIndex]
  const currentImage = gallery[activeImage]
  const surface = dark ? 'bg-[#171a16] text-white' : 'bg-white text-[#20231d]'
  const quietText = dark ? 'text-white/60' : 'text-stone-500'
  const outline = dark ? 'border-white/15' : 'border-stone-200'

  const add = () => {
    onAddToCart?.({ color: activeColor?.name, size: activeSize, quantity })
    setAdded(true)
  }

  return (
    <section
      dir={ar ? 'rtl' : 'ltr'}
      lang={language}
      className={cn('rf-product-detail w-full overflow-hidden rounded-3xl border border-stone-200/80 shadow-[0_22px_70px_rgba(27,29,25,0.07)]', surface, className)}
      style={{ '--rf-accent': accentColor } as CSSProperties}
      aria-label={ar ? 'تفاصيل المنتج' : 'Product details'}
    >
      <div className="grid grid-cols-1 gap-0 lg:grid-cols-[minmax(0,1.03fr)_minmax(0,0.97fr)]">
        <div className={cn('flex min-w-0 flex-col gap-4 p-4 sm:p-6 lg:p-8', dark ? 'bg-white/[0.035]' : 'bg-stone-50/80')}>
          <div className="relative aspect-square min-h-0 overflow-hidden rounded-2xl border border-black/5 bg-[radial-gradient(circle_at_50%_40%,#f5f6f0_0%,#e8ebe2_72%,#dfe4d8_100%)]">
            {currentImage && !imageFailed ? (
              <AnimatePresence mode="wait">
                <motion.img
                  key={currentImage.src}
                  src={currentImage.src}
                  alt={currentImage.alt ?? title}
                  initial={{ opacity: 0, scale: 1.025 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.24 }}
                  onError={() => setImageFailed(true)}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </AnimatePresence>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-stone-500">
                <span className="grid size-24 place-items-center rounded-[28px] bg-[#1b1d19] text-5xl font-semibold tracking-[-0.08em] text-[#c8f169] shadow-xl sm:size-28">W.</span>
                <span className="text-[10px] font-semibold tracking-[0.3em] text-stone-500">WEBORA / DIGITAL PRODUCT</span>
              </div>
            )}
            {badge && (
              <span className="absolute start-4 top-4 rounded-full bg-[#1b1d19] px-3 py-1.5 text-[11px] font-semibold text-[#d4ee9d] shadow-sm">
                {badge}
              </span>
            )}
            {gallery.length > 1 && (
              <span className="absolute bottom-4 end-4 rounded-full bg-black/65 px-3 py-1.5 text-[10px] font-medium text-white backdrop-blur">
                {activeImage + 1} / {gallery.length}
              </span>
            )}
          </div>
          {gallery.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {gallery.slice(0, 4).map((image, index) => (
                <button
                  key={image.src}
                  type="button"
                  onClick={() => { setActiveImage(index); setImageFailed(false) }}
                  aria-label={ar ? `عرض الصورة ${index + 1}` : `Show image ${index + 1}`}
                  aria-pressed={activeImage === index}
                  className={cn('aspect-square overflow-hidden rounded-xl border-2 bg-white transition', activeImage === index ? 'border-[var(--rf-accent)]' : 'border-transparent hover:border-stone-300')}
                >
                  <img src={image.src} alt={image.alt ?? title} className="h-full w-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col p-5 sm:p-7 lg:p-9">
          {breadcrumb.length > 0 && (
            <nav aria-label={ar ? 'مسار التنقل' : 'Breadcrumb'} className={cn('mb-5 flex flex-wrap items-center gap-2 text-[11px]', quietText)}>
              {breadcrumb.map((part, index) => (
                <span key={`${part}-${index}`} className="inline-flex items-center gap-2">
                  {index > 0 && <span aria-hidden="true" className="text-stone-400">/</span>}
                  <span aria-current={index === breadcrumb.length - 1 ? 'page' : undefined} className={index === breadcrumb.length - 1 ? (dark ? 'font-semibold text-white' : 'font-semibold text-stone-800') : ''}>{part}</span>
                </span>
              ))}
            </nav>
          )}

          <h1 className="text-2xl font-semibold leading-[1.45] tracking-tight sm:text-3xl">{title}</h1>

          {typeof rating === 'number' && rating > 0 && typeof reviewCount === 'number' && reviewCount > 0 && (
            <div className={cn('mt-3 flex items-center gap-2 text-xs', quietText)}>
              <span aria-label={ar ? `التقييم ${rating} من 5` : `Rating ${rating} out of 5`} className="tracking-[0.15em] text-amber-500">★★★★★</span>
              <span>{rating.toFixed(1)}</span>
              <span>·</span>
              <span>{reviewCount.toLocaleString(ar ? 'ar-SA' : 'en-US')} {ar ? 'تقييم' : 'reviews'}</span>
            </div>
          )}

          <div className={cn('mt-5 flex flex-wrap items-center gap-3 border-b pb-5', outline)}>
            <span className="text-2xl font-semibold tracking-tight">{price}</span>
            {compareAtPrice && <span className={cn('text-sm line-through', quietText)}>{compareAtPrice}</span>}
          </div>

          {description && <p className={cn('mt-5 text-sm leading-8', quietText)}>{description}</p>}

          {colors.length > 0 && (
            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold">{ar ? 'اللون' : 'Color'}</span>
                <span className={quietText}>{activeColor?.name}</span>
              </div>
              <div role="radiogroup" aria-label={ar ? 'اختر اللون' : 'Choose color'} className="flex flex-wrap gap-3">
                {colors.map((color, index) => (
                  <button
                    key={color.name}
                    type="button"
                    role="radio"
                    aria-checked={colorIndex === index}
                    aria-label={color.name}
                    onClick={() => setColorIndex(index)}
                    className={cn('grid size-9 place-items-center rounded-full border-2 p-1 transition', colorIndex === index ? 'border-[var(--rf-accent)]' : 'border-transparent hover:border-stone-300')}
                  >
                    <span className="size-full rounded-full border border-black/10" style={{ backgroundColor: color.color }} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {sizes.length > 0 && (
            <div className="mt-6">
              <div className="mb-3 text-xs font-semibold">{ar ? 'المقاس' : 'Size'}</div>
              <div role="radiogroup" aria-label={ar ? 'اختر المقاس' : 'Choose size'} className="flex flex-wrap gap-2">
                {sizes.map((size, index) => (
                  <button
                    key={size}
                    type="button"
                    role="radio"
                    aria-checked={sizeIndex === index}
                    onClick={() => setSizeIndex(index)}
                    className={cn('min-w-12 rounded-lg border px-3 py-2 text-xs transition', sizeIndex === index ? 'border-[#1b1d19] bg-[#1b1d19] text-white' : cn(outline, dark ? 'text-white hover:bg-white/10' : 'text-stone-700 hover:bg-stone-50'))}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <div className={cn('inline-flex items-center rounded-xl border p-1', outline)}>
              <button type="button" onClick={() => setQuantity(value => Math.max(1, value - 1))} className="grid size-9 place-items-center rounded-lg text-lg transition hover:bg-stone-100/10" aria-label={ar ? 'تقليل الكمية' : 'Decrease quantity'}>−</button>
              <span className="min-w-9 text-center text-sm tabular-nums" aria-live="polite">{quantity}</span>
              <button type="button" onClick={() => setQuantity(value => value + 1)} className="grid size-9 place-items-center rounded-lg text-lg transition hover:bg-stone-100/10" aria-label={ar ? 'زيادة الكمية' : 'Increase quantity'}>+</button>
            </div>
            <span className={cn('text-[11px]', quietText)}>{ar ? 'الكمية' : 'Quantity'}</span>
          </div>

          <button
            type="button"
            onClick={add}
            disabled={!onAddToCart}
            className="mt-6 inline-flex min-h-13 w-full items-center justify-center gap-3 rounded-xl bg-[#1b1d19] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_22px_rgba(27,29,25,0.15)] transition hover:-translate-y-0.5 hover:bg-[#30352b] disabled:cursor-not-allowed disabled:opacity-50"
            style={{ backgroundColor: added ? '#547332' : undefined }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={added ? 'added' : 'add'} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.16 }}>
                {added ? (ar ? 'تمت الإضافة' : 'Added to cart') : (buttonLabel ?? (ar ? 'أضف إلى السلة' : 'Add to cart'))}
              </motion.span>
            </AnimatePresence>
            <span aria-hidden="true">{added ? '✓' : '↗'}</span>
          </button>

          {availableTabs.length > 0 && (
            <div className={cn('mt-8 border-t pt-5', outline)}>
              <div role="tablist" aria-label={ar ? 'معلومات المنتج' : 'Product information'} className={cn('flex flex-wrap gap-5 border-b', outline)}>
                {availableTabs.map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn('relative pb-3 text-xs transition', activeTab === tab.id ? 'font-semibold text-[var(--rf-accent)]' : quietText)}
                  >
                    {tab.label}
                    {activeTab === tab.id && <motion.span layoutId="rf-product-tab" className="absolute inset-x-0 bottom-[-1px] h-0.5 bg-[var(--rf-accent)]" />}
                  </button>
                ))}
              </div>
              <div className="min-h-24 pt-4">
                <AnimatePresence mode="wait">
                  <motion.div key={activeTab} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
                    {activeTab === 'description' && <p className={cn('whitespace-pre-line text-xs leading-7', quietText)}>{longDescription ?? description}</p>}
                    {activeTab === 'specs' && (
                      <dl className="grid gap-3 sm:grid-cols-2">
                        {specs.map(spec => (
                          <div key={spec.label} className={cn('flex flex-col gap-1 rounded-lg border p-3', outline)}>
                            <dt className={cn('text-[10px]', quietText)}>{spec.label}</dt>
                            <dd className="text-xs font-medium">{spec.value}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {activeTab === 'reviews' && <p className={cn('whitespace-pre-line text-xs leading-7', quietText)}>{reviewsBody}</p>}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
