import { useState } from 'react'

type Language = 'ar' | 'en'

const copy = {
  ar: {
    announcement: 'حلول رقمية تصنع حضورك القادم',
    nav: ['القوالب', 'الخدمات', 'الاستضافة', 'من نحن'],
    contact: 'تواصل معنا',
    eyebrow: 'مساحتك الرقمية تبدأ من هنا',
    title: 'كل ما يحتاجه مشروعك،',
    titleAccent: 'في عالم رقمي واحد.',
    description: 'قوالب مواقع احترافية، تطوير مخصص، واستضافة موثوقة. أدوات رقمية تساعد أفكارك على النمو بثقة.',
    explore: 'استكشف الحلول',
    custom: 'اطلب خدمة مخصصة',
    note: 'تصميم متقن. تجربة أبسط. نتائج أوضح.',
    sectionEyebrow: 'ماذا نقدم',
    sectionTitle: 'حلول رقمية لكل مرحلة',
    sectionDesc: 'ابدأ بما تحتاجه اليوم، وطوّر تجربتك عندما تكون مستعداً.',
    cards: [
      { no: '01', title: 'قوالب رقمية جاهزة', desc: 'ابدأ بسرعة مع قوالب مواقع ومتاجر ولوحات تحكم قابلة للتخصيص.', tag: 'استكشف القوالب', icon: '◫' },
      { no: '02', title: 'تطوير حسب الطلب', desc: 'مواقع وأنظمة وتجارب رقمية تُبنى حول احتياجات عملك.', tag: 'اكتشف الخدمات', icon: '⌘' },
      { no: '03', title: 'استضافة موثوقة', desc: 'حلول استضافة ونطاقات وبريد احترافي لدعم حضورك الرقمي.', tag: 'عرض الباقات', icon: '⌁' },
    ],
    featureEyebrow: 'لماذا ويبورا',
    featureTitle: 'تقنية واضحة، دون تعقيد.',
    featureDesc: 'نجمع التصميم والتطوير والبنية التقنية في تجربة واحدة تساعدك على التركيز على عملك.',
    features: ['تجربة عربية وإنجليزية متكاملة', 'تصميم متجاوب لجميع الشاشات', 'حلول قابلة للتوسع مع نمو مشروعك'],
    ctaTitle: 'لديك فكرة تستحق أن ترى النور؟',
    ctaDesc: 'أخبرنا بما تحتاجه، ولنبدأ بتحديد الحل الرقمي المناسب.',
    cta: 'ابدأ محادثة',
    footer: 'حلول رقمية تُصمم لتناسب طموحك.',
    rights: 'جميع الحقوق محفوظة.',
  },
  en: {
    announcement: 'Digital solutions for what comes next',
    nav: ['Templates', 'Services', 'Hosting', 'About'],
    contact: 'Get in touch',
    eyebrow: 'Your digital space starts here',
    title: 'Everything your business needs,',
    titleAccent: 'in one digital world.',
    description: 'Professional website templates, custom development, and dependable hosting. Digital tools that help your ideas grow with confidence.',
    explore: 'Explore solutions',
    custom: 'Request a custom service',
    note: 'Thoughtful design. Simpler experiences. Clearer results.',
    sectionEyebrow: 'What we do',
    sectionTitle: 'Digital solutions for every stage',
    sectionDesc: 'Start with what you need today, and expand when you are ready.',
    cards: [
      { no: '01', title: 'Ready-made templates', desc: 'Launch faster with customizable website, storefront, and dashboard templates.', tag: 'Explore templates', icon: '◫' },
      { no: '02', title: 'Custom development', desc: 'Websites, systems, and digital experiences built around your business needs.', tag: 'Explore services', icon: '⌘' },
      { no: '03', title: 'Reliable hosting', desc: 'Hosting, domains, and professional email to support your online presence.', tag: 'View plans', icon: '⌁' },
    ],
    featureEyebrow: 'Why WEBORA',
    featureTitle: 'Technology, without the complexity.',
    featureDesc: 'We bring design, development, and infrastructure together so you can focus on your business.',
    features: ['Complete Arabic and English experience', 'Responsive across all screen sizes', 'Solutions that scale with your business'],
    ctaTitle: 'Have an idea ready to take shape?',
    ctaDesc: 'Tell us what you need and let’s find the right digital solution.',
    cta: 'Start a conversation',
    footer: 'Digital solutions designed around your ambition.',
    rights: 'All rights reserved.',
  },
}

function App() {
  const [language, setLanguage] = useState<Language>('ar')
  const t = copy[language]
  const isArabic = language === 'ar'

  return (
    <main className={isArabic ? 'app arabic' : 'app english'} dir={isArabic ? 'rtl' : 'ltr'} lang={language}>
      <div className="announcement"><span className="announcement-dot" />{t.announcement}</div>
      <header className="site-header">
        <a className="brand" href="#home" aria-label="WEBORA home"><span className="brand-mark">W</span><span>WEBORA<span className="brand-period">.</span></span></a>
        <nav className="main-nav" aria-label="Main navigation">
          {t.nav.map((item, index) => <a key={item} href={['#templates', '#services', '#hosting', '#about'][index]}>{item}</a>)}
        </nav>
        <div className="header-actions">
          <button className="language-switch" onClick={() => setLanguage(isArabic ? 'en' : 'ar')} aria-label="Change language">{isArabic ? 'EN' : 'عربي'} <span>↗</span></button>
          <a className="header-contact" href="https://wa.me/966503104101" target="_blank" rel="noreferrer">{t.contact}<span>↗</span></a>
        </div>
      </header>

      <section className="hero" id="home">
        <div className="hero-copy">
          <div className="eyebrow"><span />{t.eyebrow}</div>
          <h1>{t.title}<br /><span>{t.titleAccent}</span></h1>
          <p className="hero-description">{t.description}</p>
          <div className="hero-actions">
            <a className="button button-dark" href="#solutions">{t.explore}<span>↗</span></a>
            <a className="button button-light" href="https://wa.me/966503104101" target="_blank" rel="noreferrer">{t.custom}</a>
          </div>
          <div className="hero-note"><span className="note-line" />{t.note}</div>
        </div>
        <div className="hero-art" aria-label="WEBORA digital architecture visual">
          <img className="hero-art-image" src="/images/hero/webora-hero.webp" alt="" aria-hidden="true" />
          <div className="hero-art-overlay" aria-hidden="true">
            <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
            <div className="art-core"><span>W</span><i>WEBORA</i></div>
            <div className="art-label label-top">DIGITAL / 01</div><div className="art-label label-bottom">DESIGN · BUILD · GROW</div>
            <div className="art-cross cross-one">+</div><div className="art-cross cross-two">+</div>
          </div>
        </div>
      </section>

      <section className="solutions section-wrap" id="solutions">
        <div className="section-heading">
          <div><div className="eyebrow"><span />{t.sectionEyebrow}</div><h2>{t.sectionTitle}</h2></div>
          <p>{t.sectionDesc}</p>
        </div>
        <div className="solution-grid">
          {t.cards.map((card, index) => <article className="solution-card" id={['templates', 'services', 'hosting'][index]} key={card.no}>
            <div className="card-top"><span>{card.no} / 03</span><span className="card-icon">{card.icon}</span></div>
            <div className="card-content"><h3>{card.title}</h3><p>{card.desc}</p><a href="https://wa.me/966503104101" target="_blank" rel="noreferrer">{card.tag}<span>↗</span></a></div>
          </article>)}
        </div>
      </section>

      <section className="about-section section-wrap" id="about">
        <div className="about-visual"><div className="about-big-type">W<span>.</span></div><div className="about-caption">WEBORA / DIGITAL PARTNER</div></div>
        <div className="about-copy"><div className="eyebrow"><span />{t.featureEyebrow}</div><h2>{t.featureTitle}</h2><p>{t.featureDesc}</p><ul>{t.features.map(item => <li key={item}><span>↗</span>{item}</li>)}</ul></div>
      </section>

      <section className="cta-section">
        <div className="cta-inner"><div className="eyebrow"><span />WEBORA / LET’S BUILD</div><h2>{t.ctaTitle}</h2><p>{t.ctaDesc}</p><a className="button button-white" href="https://wa.me/966503104101" target="_blank" rel="noreferrer">{t.cta}<span>↗</span></a></div>
        <div className="cta-watermark">W.</div>
      </section>

      <footer className="site-footer"><a className="brand footer-brand" href="#home"><span className="brand-mark">W</span><span>WEBORA<span className="brand-period">.</span></span></a><p>{t.footer}</p><span>© {new Date().getFullYear()} WEBORA. {t.rights}</span></footer>
    </main>
  )
}

export default App