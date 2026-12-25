import { t } from './lang'
import { Link, useRouterState } from '@tanstack/react-router'
import { useState, useEffect, useRef } from 'react'
import {
  ArrowDown,
  ArrowUpLeft,
  ArrowLeft,
  Menu,
  X,
  Volume2,
  VolumeX,
  Pause,
  Play,
  Mail,
  Phone,
  Plus,
} from 'lucide-react'
import { FaInstagram, FaFacebookF, FaLinkedinIn, FaTiktok, FaWhatsapp } from 'react-icons/fa6'
import { Mark, Wheat, Location, external, group, instagram, maps, LanguageSwitch } from './common'
import { useWorkshops } from './api'
import { WorkshopList } from './workshops'
import Tour from './Tour'

const socials = [
  [t('إنستغرام'), instagram, FaInstagram],
  [t('فيسبوك'), 'https://www.facebook.com/people/Al-Baydar/61591810820698/', FaFacebookF],
  [t('لينكدإن'), 'https://www.linkedin.com/company/al-baydar', FaLinkedinIn],
  [t('تيك توك'), 'https://www.tiktok.com/@albaydr1', FaTiktok],
  [
    t('واتساب'),
    'https://api.whatsapp.com/send/?phone=972544321251&text&type=phone_number&app_absent=0',
    FaWhatsapp,
  ],
] as const
function Socials() {
  return (
    <div className="row socials">
      {socials.map(([label, url, Icon]) => (
        <a key={label} href={url} className="circle" aria-label={label} title={label} {...external}>
          <Icon />
        </a>
      ))}
    </div>
  )
}
function Contacts() {
  return (
    <div className="contactLinks">
      <Location />
      <a href="tel:+972544321251">
        <Phone size={18} />
        <bdi>054-432-1251</bdi>
      </a>
      <a href="mailto:info@baydr.org">
        <Mail size={18} />
        info@baydr.org
      </a>
    </div>
  )
}
function Nav({ close, label = t('التصفّح الرئيسي') }: { close?: () => void; label?: string }) {
  return (
    <nav onClick={close} aria-label={label}>
      <Link to="/" hash="about">
        {t('عن البيدر')}
      </Link>
      <Link to="/" hash="community">
        {t('مساحات البيدر')}
      </Link>
      <Link to="/workshops">{t('ورش العمل')}</Link>
      <Link to="/contact">{t('تواصل معنا')}</Link>
    </nav>
  )
}
export function SiteHeader() {
  const home = useRouterState({ select: (s) => s.location.pathname === '/' })
  const [open, set] = useState(false)
  const [scrolled, scroll] = useState(false)
  useEffect(() => {
    const listen = () => scroll(scrollY > 44)
    listen()
    addEventListener('scroll', listen, { passive: true })
    return () => removeEventListener('scroll', listen)
  }, [])
  return (
    <header
      className={'header ' + (scrolled || open ? 'fixed ' : '') + (home ? 'home' : '')}
      onKeyDown={(e) => {
        if (e.key === 'Escape') set(false)
      }}
    >
      <div className="bar">
        <Link to="/" className="brand" onClick={() => set(false)}>
          <img
            className="brandIcon"
            src="/media/baydar-square.png"
            alt={t('البيدر')}
            width="60"
            height="60"
          />
        </Link>
        <Nav />
        <div className="barEnd">
          <LanguageSwitch />
          <Link to="/workshops" className="btn gold" onClick={() => set(false)}>
            {t('احجز مقعدك')} <ArrowUpLeft size={20} />
          </Link>
        </div>
        <button
          className="menu circle"
          aria-label={open ? t('إغلاق القائمة') : t('القائمة')}
          aria-expanded={open}
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <div className="mobileNav">
          <Nav close={() => set(false)} />
        </div>
      )}
    </header>
  )
}
export function SiteFooter() {
  return (
    <footer>
      <div className="wrap">
        <div className="footGrid">
          <Link to="/">
            <img alt={t('البيدر AlBaydar')} width="190" height="149" src="/media/albaydar-footer.webp" />
          </Link>
          <Nav label={t('روابط أسفل الصفحة')} />
          <Contacts />
        </div>
        <nav className="legalLinks" aria-label={t('معلومات قانونية')}>
          <Link to="/privacy">{t('سياسة الخصوصية')}</Link>
          <Link to="/terms">{t('شروط الاستخدام')}</Link>
          <Link to="/accessibility">{t('إتاحة الموقع')}</Link>
          <Link to="/unsubscribe">{t('إلغاء الاشتراك')}</Link>
        </nav>
        <div className="split">
          <small>
            © {new Date().getFullYear()} {t('البيدر')}
          </small>
          <Socials />
        </div>
      </div>
    </footer>
  )
}
const moments = [
  ['community', t('مجتمع يلتقي وينتمي')],
  ['guidance', t('معرفة تُشارك')],
  ['craft', t('أفكار تتحوّل إلى فعل')],
]
const photos = ['albaydar-spaces-backdrop.webp', ...moments.map(([id]) => 'about-' + id + '1600.webp')]
function Hero({ topics }: { topics: string[] }) {
  const [slide, setSlide] = useState(0)
  const [paused, pause] = useState(false)
  const [seen, see] = useState(false)
  const hero = useRef<HTMLElement>(null),
    word = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (paused) return
    const timer = setInterval(() => {
      if (document.hidden || scrollY > innerHeight) return
      const next = (slide + 1) % photos.length
      // Never fade to a photo that is still downloading.
      if (hero.current?.querySelectorAll<HTMLImageElement>('.photos img')[next].complete) setSlide(next)
    }, 6000)
    return () => clearInterval(timer)
  }, [slide, paused])
  // Draw the line again each time the word comes back into view.
  useEffect(() => {
    const observer = new IntersectionObserver(([event]) => see(event.isIntersecting), {
      threshold: 0.6,
      rootMargin: '-74px 0px 0px',
    })
    observer.observe(word.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const move = () => {
      if (scrollY <= innerHeight * 1.3) hero.current?.style.setProperty('--drift', scrollY * 0.23 + 'px')
    }
    window.addEventListener('scroll', move, { passive: true })
    move()
    return () => window.removeEventListener('scroll', move)
  }, [])
  return (
    <section className="hero" ref={hero}>
      <div className="photos">
        {photos.map((photo, i) => (
          <img
            key={photo}
            src={'/media/' + photo}
            alt=""
            fetchPriority={i === 0 ? 'high' : 'low'}
            className={slide === i ? 'shown' : ''}
          />
        ))}
      </div>
      <div className="invitation">
        <h1>
          <span className="signature">
            <Mark />
          </span>
          <span>
            {t('بيتٌ للمعرفة')}{' '}
            <span className={'lined ' + (seen ? 'seen' : '')} ref={word}>
              {t('والحِرفة')}
              <svg aria-hidden="true" viewBox="0 0 160 13" preserveAspectRatio="none">
                <path d="M1 9Q59 -4 159 5L150 8Q88 5 32 11L40 8Q24 9 1 12Z" />
              </svg>
            </span>
          </span>
        </h1>
        <p>
          {t('مساحة بتتعلّم فيها، تلتقي، وتعمل أثر.')}
          <br /> {t('نجلس معاً، نصنع معاً، ونتعلّم من بعضنا.')}
        </p>
        <a className="btn gold enter" href="#about">
          {t('تعرّف علينا')} <ArrowDown size={19} />
        </a>
      </div>
      <div className="topics" aria-hidden="true">
        {topics.slice(0, 6).map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      <div className="heroBase split">
        <Location />
        <div className="row slides" dir="ltr">
          <button
            className="circle"
            aria-label={paused ? t('تشغيل تبديل الصور') : t('إيقاف تبديل الصور')}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
          <div className="counter">
            0{slide + 1}
            <span>
              <i style={{ width: (slide + 1) * 25 + '%' }} />
            </span>
            04
          </div>
        </div>
      </div>
    </section>
  )
}
function StoryVideo() {
  const video = useRef<HTMLVideoElement>(null)
  const [muted, mute] = useState(true),
    [playing, play] = useState(false)
  const paused = useRef(false)
  useEffect(() => {
    const el = video.current!
    const observer = new IntersectionObserver(
      ([event]) => {
        if (!event.isIntersecting) el.pause()
        else if (!paused.current) void el.play().catch(() => {})
      },
      { threshold: 0.01 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  function sound() {
    const v = video.current!
    v.muted = !muted
    mute(!muted)
    if (v.paused) {
      paused.current = false
      void v.play()
    }
  }
  return (
    <div className="video">
      <video
        ref={video}
        muted={muted}
        loop
        playsInline
        poster="/media/albaydar-about-poster.jpg"
        preload="none"
        onClick={sound}
        onPlay={() => play(true)}
        onPause={() => play(false)}
        aria-label={t('حكاية البيدر')}
      >
        <source src="/media/story.webm" type="video/webm" />
        <source src="/media/story.mp4" type="video/mp4" />
      </video>
      <div className="split">
        <button className="inline" onClick={sound}>
          {muted ? <VolumeX /> : <Volume2 />}
          {muted ? t('اضغط لتشغيل الصوت') : t('كتم الصوت')}
        </button>
        <button
          className="circle"
          aria-label={playing ? t('إيقاف مؤقت') : t('تشغيل')}
          onClick={() => {
            paused.current = playing
            if (playing) video.current!.pause()
            else void video.current!.play()
          }}
        >
          {playing ? <Pause /> : <Play />}
        </button>
      </div>
    </div>
  )
}
function About() {
  return (
    <section className="wrap block" id="about">
      <div className="story">
        <div>
          <h2>
            {t('عن البيدر')}
            <span>{t('بداية الحكاية')}</span>
          </h2>
          <p className="lead">
            {t(
              'مساحة مجتمعية إبداعية ترافق الشباب والشابات من الفكرة إلى الفعل، ومن العزلة إلى الانتماء.',
            )}
          </p>
          <p>
            {t(
              'في البيدر تلتقي المعرفة بالتجربة والاحتواء. نفتح مساحة آمنة لاكتشاف الذات وبناء المهارات، ليجد كل شاب وشابة المربّي والمرشد والمجتمع الذي يساعدهم على صناعة أثر حقيقي ومستدام.',
            )}
          </p>
          <Location />
          <details>
            <summary>
              {t('ماذا نقدّم؟')} <Plus />
            </summary>
            <ul>
              {[
                t('ورش عمل وتدريب'),
                t('جلسات إرشاد وتوجيه'),
                t('مساحات عمل مشتركة'),
                t('دعم مشاريع شبابية'),
                t('فعاليات مجتمعية'),
              ].map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </details>
        </div>
        <StoryVideo />
      </div>
      <div className="values">
        {[t('مجتمع داعم'), t('مساحة للمبادرة'), t('أثر يستمر')].map((v) => (
          <span key={v}>
            <Wheat />
            {v}
          </span>
        ))}
      </div>
      <div className="gallery">
        {moments.map(([id, text]) => (
          <div key={id}>
            <span>
              <img loading="lazy" alt="" src={'/media/about-' + id + '720.webp'} />
            </span>
            <strong>{text}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}
export function Home() {
  const state = useWorkshops()
  return (
    <main>
      <Hero topics={[...new Set(state.rows?.map((w) => w.category))]} />
      <About />
      <Tour />
      <section className="block wrap" id="workshops">
        <div className="split title">
          <h2>{t('ورش العمل')}</h2>
          <Link className="inline underline" to="/workshops">
            {t('كل الورش')} <ArrowLeft size={19} />
          </Link>
        </div>
        <WorkshopList {...state} rows={state.rows?.slice(0, 3)} />
      </section>
      <div className="closing">
        <Wheat />
        <h2>{t('البيدر مش بس مكان…')}</h2>
        <p>{t('هو مساحة بتتعلّم فيها، تشتغل، تلتقي، وتعمل أثر.')}</p>
      </div>
    </main>
  )
}
export function Contact() {
  return (
    <main className="wrap page contact">
      <section>
        <h1>{t('تواصل معنا')}</h1>
        <Contacts />
        <Socials />
        <a className="btn" href={group} {...external}>
          <FaWhatsapp />
          {t('انضم لمجموعة الواتساب')} <ArrowUpLeft />
        </a>
      </section>
      <a className="map" href={maps} {...external}>
        <img src="/media/albaydar-spaces-backdrop.webp" alt={t('مدخل البيدر')} />
        <span>
          <img src="/media/H-01-Locaiton720.webp" alt="" />
          {t('افتح الموقع على الخريطة')} <ArrowUpLeft />
        </span>
      </a>
    </main>
  )
}
