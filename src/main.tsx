import { lazy, Suspense, useEffect } from 'react'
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
import '@fontsource-variable/noto-sans-arabic/wght.css'
import '@fontsource/amiri/arabic-700.css'
import './style.css'

const Admin = lazy(() => import('./admin'))
function Missing() {
  return (
    <main className="page wrap">
      <h1>الصفحة غير موجودة</h1>
      <a className="btn" href="/">
        العودة للبيدر
      </a>
    </main>
  )
}
const root = createRootRoute({ component: () => <Outlet />, notFoundComponent: Missing })
function Metadata() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  useEffect(() => {
    const [title, content] =
      path === '/'
        ? ['البيدر، بيتٌ للمعرفة والحِرفة', 'مساحة مجتمعية إبداعية في القدس، جبل الزيتون.']
        : path === '/workshops'
          ? ['ورش العمل في البيدر', 'ورش العمل القادمة والحجز في البيدر.']
          : path === '/contact'
            ? ['تواصل مع البيدر', 'موقع البيدر في القدس وقنوات التواصل.']
            : ['تفاصيل الورشة والحجز في البيدر', 'موعد الورشة ومعلومات الحجز.']
    document.title = title
    document.querySelector('meta[name="description"]')?.setAttribute('content', content)
  }, [path])
  return null
}
const publicLayout = createRoute({
  getParentRoute: () => root,
  id: 'public',
  component: () => (
    <>
      <Metadata />
      <SiteHeader />
      <Outlet />
      <SiteFooter />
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
const admin = createRoute({
  getParentRoute: () => root,
  path: '/admin',
  component: () => (
    <Suspense fallback={<p className="wrap">جارٍ التحميل…</p>}>
      <Admin />
    </Suspense>
  ),
})
const router = createRouter({
  routeTree: root.addChildren([publicLayout.addChildren([home, listing, detail, contact]), admin]),
  scrollRestoration: true,
  defaultErrorComponent: () => (
    <main className="page wrap">
      <h1>تعذّر فتح الصفحة</h1>
      <a href="/">العودة للبيدر</a>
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
