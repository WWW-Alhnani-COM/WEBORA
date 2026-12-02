import { useStorefront } from '../state/StorefrontContext'
import { TemplateCard } from '../components/catalog/TemplateCard'

export function HomePage() {
  const { page,ar,t,navigate,templates,services,categories,setCategory } = useStorefront()
  return (
    page === 'home' && <>
      <section className="hero commerce-hero" id="home">
        <div className="hero-copy"><div className="eyebrow"><span />{t('مساحتك الرقمية تبدأ من هنا','Your digital space starts here')}</div>
          <h1>{t('كل ما يحتاجه مشروعك،','Everything your business needs,')}<br /><span>{t('في عالم رقمي واحد.','in one digital world.')}</span></h1>
          <p className="hero-description">{t('قوالب مواقع احترافية، تطوير مخصص، واستضافة موثوقة. أدوات رقمية تساعد أفكارك على النمو بثقة.','Professional website templates, custom development, and dependable hosting for your growing business.')}</p>
          <div className="hero-actions"><button className="button button-dark" onClick={() => navigate('templates')}>{t('استكشف القوالب','Explore templates')} ↗</button><button className="button button-light" onClick={() => navigate('services')}>{t('اطلب خدمة مخصصة','Request a service')}</button></div>
          <div className="hero-note"><span className="note-line" />{t('تصميم متقن. تجربة أبسط. نتائج أوضح.','Thoughtful design. Simpler experiences. Clearer results.')}</div>
        </div>
        <div className="hero-art" aria-label="WEBORA digital architecture visual"><img className="hero-art-image" src="/images/hero/webora-hero.webp" alt="" aria-hidden="true" /><div className="hero-art-overlay" aria-hidden="true"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-core"><span>W</span><i>WEBORA</i></div><div className="art-label label-top">DIGITAL / 01</div><div className="art-label label-bottom">DESIGN · BUILD · GROW</div><div className="art-cross cross-one">+</div><div className="art-cross cross-two">+</div></div></div>
      </section>
      <section className="section-wrap home-catalog"><div className="section-heading"><div><div className="eyebrow"><span />{t('قوالب مختارة','CURATED TEMPLATES')}</div><h2>{t('ابدأ مشروعك من أساس جاهز','A head start for your next project')}</h2></div><button className="text-link" onClick={() => navigate('templates')}>{t('عرض جميع القوالب','Browse all templates')} ↗</button></div><div className="product-grid">{templates.slice(0,3).map(item => <TemplateCard key={item.id} item={item} />)}</div></section>
      <section className="section-wrap home-services"><div className="section-heading"><div><div className="eyebrow"><span />{t('خدماتنا','OUR SERVICES')}</div><h2>{t('من الفكرة إلى الإطلاق','From idea to launch')}</h2></div><button className="text-link" onClick={() => navigate('services')}>{t('كل الخدمات','All services')} ↗</button></div><div className="service-grid">{services.slice(0,3).map(service => <article className="service-card" key={service.id}><span className="service-number">0{services.indexOf(service)+1}</span><h3>{ar ? service.title : service.en}</h3><p>{ar ? service.desc : service.enDesc}</p><button onClick={() => navigate('services')}>{t('اطلب الخدمة','Request service')} ↗</button></article>)}</div></section>
      <section className="section-wrap category-discovery"><div className="section-heading"><div><div className="eyebrow"><span />{t('تصفح حسب المجال','BROWSE BY INDUSTRY')}</div><h2>{t('قوالب لمجالات متنوعة','Templates for different industries')}</h2></div><button className="text-link" onClick={() => navigate('templates')}>{t('كل التصنيفات','All categories')} ↗</button></div><div className="category-discovery-grid">{categories.filter(item => item !== 'الكل').slice(0,6).map((item,index) => <button key={item} onClick={() => { setCategory(item); navigate('templates') }}><span>0{index+1}</span><strong>{ar ? item : templates.find(template => template.category === item)?.categoryEn}</strong><i>↗</i></button>)}</div></section>
      <section className="home-hosting"><div><div className="eyebrow"><span />{t('استضافة تناسب نموك','HOSTING THAT SCALES')}</div><h2>{t('بنية موثوقة لحضورك الرقمي.','Reliable infrastructure for your online presence.')}</h2><p>{t('اختر باقة استضافة واضحة، وابدأ بتجهيز موقعك.','Choose a straightforward hosting plan and get your website ready.')}</p><button className="button button-white" onClick={() => navigate('hosting')}>{t('استكشف الباقات','Explore plans')} ↗</button></div><div className="hosting-orbit">W.</div></section>
    </>}
  )
}
