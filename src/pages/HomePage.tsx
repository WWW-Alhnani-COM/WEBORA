import { useEffect, useState } from 'react'
import { useStorefront } from '../state/StorefrontContext'
import { TemplateCard } from '../components/catalog/TemplateCard'

export function HomePage() {
  const { page,ar,t,navigate,templates,services,categories,setCategory } = useStorefront()
  const slides = [
    { eyebrow: t('مساحتك الرقمية تبدأ من هنا','Your digital space starts here'), title: t('كل ما يحتاجه مشروعك،','Everything your business needs,'), accent: t('في عالم رقمي واحد.','in one digital world.'), description: t('قوالب مواقع احترافية، تطوير مخصص، واستضافة موثوقة. أدوات رقمية تساعد أفكارك على النمو بثقة.','Professional website templates, custom development, and dependable hosting for your growing business.'), primary: t('استكشف القوالب','Explore templates'), secondary: t('اطلب خدمة مخصصة','Request a service'), target: 'templates' as const },
    { eyebrow: t('حلول رقمية تنمو معك','Digital solutions that grow with you'), title: t('حوّل فكرتك إلى','Turn your idea into'), accent: t('تجربة رقمية متكاملة.','a complete digital experience.'), description: t('من تصميم المواقع إلى تطوير المنصات والحلول المخصصة، نبني تجربة تناسب أهداف أعمالك.','From websites to platforms and tailored solutions, we build digital experiences around your business goals.'), primary: t('اكتشف خدماتنا','Explore services'), secondary: t('تحدث مع فريقنا','Talk to our team'), target: 'services' as const },
    { eyebrow: t('استضافة تدعم طموحك','Hosting for your ambitions'), title: t('أطلق حضورك','Launch your online'), accent: t('الرقمي بثقة.','presence with confidence.'), description: t('خطط استضافة واضحة وخيارات مرنة تساعد موقعك على الانطلاق والاستمرار.','Flexible hosting plans designed to help your website launch and scale.'), primary: t('استكشف الاستضافة','Explore hosting'), secondary: t('تواصل معنا','Contact us'), target: 'hosting' as const },
  ]
  const [activeSlide, setActiveSlide] = useState(0)
  const [touchStart, setTouchStart] = useState<number | null>(null)
  useEffect(() => {
    if (page !== 'home') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return\n    const timer = window.setInterval(() => setActiveSlide(current => (current + 1) % slides.length), 6500)
    return () => window.clearInterval(timer)
  }, [page, slides.length])
  const moveSlide = (direction: number) => setActiveSlide(current => (current + direction + slides.length) % slides.length)
  const slide = slides[activeSlide]

  return (
    page === 'home' && <>
      <section className="hero commerce-hero hero-carousel" id="home" onTouchStart={event => setTouchStart(event.touches[0].clientX)} onTouchEnd={event => { if (touchStart === null) return; const distance = event.changedTouches[0].clientX - touchStart; if (Math.abs(distance) > 45) moveSlide(distance < 0 ? 1 : -1); setTouchStart(null) }} aria-roledescription="carousel">
        <div className="hero-copy hero-slide-copy" key={activeSlide}>
          <div className="eyebrow"><span />{slide.eyebrow}</div>
          <h1>{slide.title}<br /><span>{slide.accent}</span></h1>
          <p className="hero-description">{slide.description}</p>
          <div className="hero-actions"><button className="button button-dark" onClick={() => navigate(slide.target)}>{slide.primary} ↗</button><button className="button button-light" onClick={() => navigate(slide.target === 'templates' ? 'services' : 'contact')}>{slide.secondary}</button></div>
          <div className="hero-note"><span className="note-line" />{t('تصميم متقن. تجربة أبسط. نتائج أوضح.','Thoughtful design. Simpler experiences. Clearer results.')}</div>
        </div>
        <div className="hero-art" aria-label="WEBORA digital architecture visual"><img className="hero-art-image" src="/images/hero/webora-hero.webp" alt="" aria-hidden="true" /><div className="hero-art-overlay" aria-hidden="true"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-core"><span>W</span><i>WEBORA</i></div><div className="art-label label-top">DIGITAL / 01</div><div className="art-label label-bottom">DESIGN · BUILD · GROW</div><div className="art-cross cross-one">+</div><div className="art-cross cross-two">+</div></div>
          <div className="hero-carousel-controls"><button onClick={() => moveSlide(-1)} aria-label={t('الشريحة السابقة','Previous slide')}>‹</button><button onClick={() => moveSlide(1)} aria-label={t('الشريحة التالية','Next slide')}>›</button></div>
        </div>
        <div className="hero-carousel-footer"><div className="hero-carousel-dots" role="tablist" aria-label={t('شرائح الواجهة','Hero slides')}>{slides.map((item,index) => <button key={item.eyebrow} className={activeSlide === index ? 'active' : ''} onClick={() => setActiveSlide(index)} role="tab" aria-selected={activeSlide === index} aria-label={t(`الشريحة ${index+1}`,`Slide ${index+1}`)} />)}</div><span className="hero-carousel-count">{String(activeSlide+1).padStart(2,'0')} <i>/</i> {String(slides.length).padStart(2,'0')}</span></div>
      </section>
      <section className="section-wrap home-catalog"><div className="section-heading"><div><div className="eyebrow"><span />{t('قوالب مختارة','CURATED TEMPLATES')}</div><h2>{t('ابدأ مشروعك من أساس جاهز','A head start for your next project')}</h2></div><button className="text-link" onClick={() => navigate('templates')}>{t('عرض جميع القوالب','Browse all templates')} ↗</button></div><div className="product-grid">{templates.slice(0,3).map(item => <TemplateCard key={item.id} item={item} />)}</div></section>
      <section className="section-wrap home-services"><div className="section-heading"><div><div className="eyebrow"><span />{t('خدماتنا','OUR SERVICES')}</div><h2>{t('من الفكرة إلى الإطلاق','From idea to launch')}</h2></div><button className="text-link" onClick={() => navigate('services')}>{t('كل الخدمات','All services')} ↗</button></div><div className="service-grid">{services.slice(0,3).map(service => <article className="service-card" key={service.id}><span className="service-number">0{services.indexOf(service)+1}</span><h3>{ar ? service.title : service.en}</h3><p>{ar ? service.desc : service.enDesc}</p><button onClick={() => navigate('services')}>{t('اطلب الخدمة','Request service')} ↗</button></article>)}</div></section>
      <section className="section-wrap category-discovery"><div className="section-heading"><div><div className="eyebrow"><span />{t('تصفح حسب المجال','BROWSE BY INDUSTRY')}</div><h2>{t('قوالب لمجالات متنوعة','Templates for different industries')}</h2></div><button className="text-link" onClick={() => navigate('templates')}>{t('كل التصنيفات','All categories')} ↗</button></div><div className="category-discovery-grid">{categories.filter(item => item !== 'الكل').slice(0,6).map((item,index) => <button key={item} onClick={() => { setCategory(item); navigate('templates') }}><span>0{index+1}</span><strong>{ar ? item : templates.find(template => template.category === item)?.categoryEn}</strong><i>↗</i></button>)}</div></section>
      <section className="home-hosting"><div><div className="eyebrow"><span />{t('استضافة تناسب نموك','HOSTING THAT SCALES')}</div><h2>{t('بنية موثوقة لحضورك الرقمي.','Reliable infrastructure for your online presence.')}</h2><p>{t('اختر باقة استضافة واضحة، وابدأ بتجهيز موقعك.','Choose a straightforward hosting plan and get your website ready.')}</p><button className="button button-white" onClick={() => navigate('hosting')}>{t('استكشف الباقات','Explore plans')} ↗</button></div><div className="hosting-orbit">W.</div></section>
    </>
  )
}
