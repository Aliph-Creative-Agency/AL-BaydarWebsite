import { lazy, Suspense, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  Outlet,
  useRouterState,
} from '@tanstack/react-router'
import { Home, Contact, SiteHeader, SiteFooter } from './site'
import { Listing, Detail } from './workshops'
import { Privacy, Terms, Accessibility, Unsubscribe, CookieNotice } from './legal'
import '@fontsource-variable/cairo/wght.css'
import './fonts.css'
import { t, base } from './lang'
import './style.css'

const Admin = lazy(() => import('./admin'))
function Missing() {
  return (
    <main className="page wrap">
      <h1>{t('الصفحة غير موجودة')}</h1>
      <a className="btn" href={base || '/'}>
        {t('العودة للبيدر')}
      </a>
    </main>
  )
}
const root = createRootRoute({ component: () => <Outlet />, notFoundComponent: Missing })
const legal: Record<string, [string, string]> = {
  '/privacy': [t('سياسة الخصوصية في البيدر'), t('ما المعلومات التي نجمعها ولماذا، وما هي حقوقك.')],
  '/terms': [t('شروط الاستخدام والحجز في البيدر'), t('شروط استخدام الموقع وحجز الورش.')],
  '/accessibility': [t('إتاحة موقع البيدر'), t('ملاءمة الموقع للأشخاص ذوي الإعاقة وطرق التواصل.')],
  '/unsubscribe': [t('إلغاء الاشتراك في أخبار البيدر'), t('إيقاف تلقّي أخبار البيدر.')],
}
function Metadata() {
  const first = useRef(true)
  const path = useRouterState({ select: (s) => s.location.pathname })
  useEffect(() => {
    const [title, content] =
      path === '/'
        ? [t('البيدر، بيتٌ للمعرفة والحِرفة'), t('مساحة مجتمعية إبداعية في القدس، جبل الزيتون.')]
        : path === '/workshops'
          ? [t('ورش العمل في البيدر'), t('ورش العمل القادمة والحجز في البيدر.')]
          : path === '/contact'
            ? [t('تواصل مع البيدر'), t('موقع البيدر في القدس وقنوات التواصل.')]
            : legal[path] || [t('تفاصيل الورشة والحجز في البيدر'), t('موعد الورشة ومعلومات الحجز.')]
    document.title = title
    document.querySelector('meta[name="description"]')?.setAttribute('content', content)
    // Tell keyboard and screen reader users that a new page opened.
    if (first.current) first.current = false
    else if (!location.hash) document.getElementById('content')?.focus({ preventScroll: true })
  }, [path])
  return null
}
const publicLayout = createRoute({
  getParentRoute: () => root,
  id: 'public',
  component: () => (
    <>
      <Metadata />
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('content')?.focus()
        }}
      >
        {t('انتقل إلى المحتوى')}
      </a>
      <SiteHeader />
      <div id="content" tabIndex={-1}>
        <Outlet />
      </div>
      <SiteFooter />
      <CookieNotice />
    </>
  ),
})
const home = createRoute({ getParentRoute: () => publicLayout, path: '/', component: Home })
const listing = createRoute({
  getParentRoute: () => publicLayout,
  path: '/workshops',
  component: Listing,
})
const detail = createRoute({
  getParentRoute: () => publicLayout,
  path: '/workshops/$slug',
  component: () => <Detail slug={detail.useParams().slug} />,
})
const contact = createRoute({ getParentRoute: () => publicLayout, path: '/contact', component: Contact })
const legalPages = [
  createRoute({ getParentRoute: () => publicLayout, path: '/privacy', component: Privacy }),
  createRoute({ getParentRoute: () => publicLayout, path: '/terms', component: Terms }),
  createRoute({ getParentRoute: () => publicLayout, path: '/accessibility', component: Accessibility }),
  createRoute({ getParentRoute: () => publicLayout, path: '/unsubscribe', component: Unsubscribe }),
] as const
const admin = createRoute({
  getParentRoute: () => root,
  path: '/admin',
  component: () => (
    <Suspense fallback={<p className="wrap">{t('جارٍ التحميل…')}</p>}>
      <Admin />
    </Suspense>
  ),
})
const router = createRouter({
  routeTree: root.addChildren([
    publicLayout.addChildren([home, listing, detail, contact, ...legalPages]),
    admin,
  ]),
  basepath: base || '/',
  scrollRestoration: true,
  defaultErrorComponent: () => (
    <main className="page wrap">
      <h1>{t('تعذّر فتح الصفحة')}</h1>
      <a href={base || '/'}>{t('العودة للبيدر')}</a>
    </main>
  ),
})
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />)
if (import.meta.env.VITE_SENTRY_DSN && !location.pathname.startsWith('/admin')) {
  import('@sentry/react').then(({ init }) =>
    init({
      dsn: import.meta.env.VITE_SENTRY_DSN,
      sendDefaultPii: false,
      maxBreadcrumbs: 0,
      beforeSend(event) {
        delete event.request
        delete event.user
        delete event.extra
        return event
      },
    }),
  )
}

import './mobile.css'
