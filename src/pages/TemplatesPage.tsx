import { useStorefront } from '../state/StorefrontContext'
import { TemplateCard } from '../components/catalog/TemplateCard'
import { ProductDetail } from '../components/product-detail'
import { pathForPage } from '../config/routes'

export function TemplatesPage() {
  const {
    page, ar, t, categories, category, setCategory, templates, search, setSearch,
    selectedTemplate, setSelectedTemplate, money, addToCart, visibleTemplates,
  } = useStorefront()

  const returnToCatalog = () => {
    window.history.pushState({}, '', pathForPage('templates'))
    setSelectedTemplate(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    page === 'templates' && <section className="page-section">
      <div className="page-heading">
        <div className="eyebrow"><span />{t('المكتبة الرقمية','DIGITAL LIBRARY')}</div>
        <h1>{t('قوالب جاهزة لمشاريعك','Ready-made templates')}</h1>
        <p>{t('اختر نقطة انطلاق مناسبة، وخصصها لتناسب علامتك التجارية.','Choose a starting point and customize it for your brand.')}</p>
      </div>

      <div className="catalog-toolbar">
        <div className="category-chips">
          {categories.map(item => (
            <button
              className={category === item ? 'active' : ''}
              key={item}
              onClick={() => setCategory(item)}
            >
              {ar ? item : item === 'الكل' ? 'All' : templates.find(tpl => tpl.category === item)?.categoryEn}
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder={t('ابحث عن قالب...','Search templates...')}
          aria-label={t('بحث القوالب','Search templates')}
        />
      </div>

      {selectedTemplate ? (
        <div className="template-detail template-detail-enhanced">
          <button className="back-link" type="button" onClick={returnToCatalog}>
            ← {t('العودة للقوالب','Back to templates')}
          </button>
          <ProductDetail
            key={selectedTemplate.id}
            language={ar ? 'ar' : 'en'}
            breadcrumb={[
              t('القوالب','Templates'),
              ar ? selectedTemplate.category : selectedTemplate.categoryEn,
              ar ? selectedTemplate.name : selectedTemplate.categoryEn,
            ]}
            title={ar ? selectedTemplate.name : selectedTemplate.categoryEn}
            price={money(selectedTemplate.price)}
            description={ar ? selectedTemplate.description : selectedTemplate.descriptionEn}
            longDescription={ar ? selectedTemplate.description : selectedTemplate.descriptionEn}
            gallery={selectedTemplate.imageUrl ? [{ src: selectedTemplate.imageUrl, alt: selectedTemplate.name }] : []}
            specs={[
              { label: t('التصنيف','Category'), value: ar ? selectedTemplate.category : selectedTemplate.categoryEn },
              { label: t('التقنيات','Technology'), value: selectedTemplate.stack },
            ]}
            buttonLabel={t('أضف إلى السلة','Add to cart')}
            onAddToCart={({ quantity }) => addToCart({
              id: selectedTemplate.id,
              name: ar ? selectedTemplate.name : selectedTemplate.categoryEn,
              price: selectedTemplate.price,
              qty: quantity,
              kind: 'template',
            })}
            accentColor="#8cae43"
          />
        </div>
      ) : (
        <div className="product-grid">
          {visibleTemplates.map(item => <TemplateCard key={item.id} item={item} />)}
          {visibleTemplates.length === 0 && (
            <p className="empty-state">{t('لا توجد قوالب مطابقة للبحث.','No templates match your search.')}</p>
          )}
        </div>
      )}
    </section>
  )
}
