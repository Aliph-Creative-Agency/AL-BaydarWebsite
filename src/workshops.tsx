import { useRef, useState, type FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowUpLeft, ArrowRight, CalendarDays, Clock, Users, UserRound } from 'lucide-react'
import { FaWhatsapp } from 'react-icons/fa6'
import { Dialog, external, group } from './common'
import { useWorkshops, api, type ApiError } from './api'
import { t, english } from './lang'
import { date, hour, type Workshop } from './model'

function Availability({ w }: { w: Workshop }) {
  return (
    <span className="inline">
      <Users size={18} />
      {w.completed
        ? t('ورشة منتهية')
        : w.remaining
          ? t('المتبقي ') + w.remaining
          : t('اكتمل العدد · المتبقي 0')}{' '}
      {t('· السعة')} {w.capacity}
    </span>
  )
}
function Load({ error, retry }: { error?: string; retry: () => void }) {
  return (
    <div role="status">
      {error ? (
        <>
          <p>{error}</p>
          <button className="btn" onClick={retry}>
            {t('حاول مجددًا')}
          </button>
        </>
      ) : (
        t('جارٍ تحميل الورش…')
      )}
    </div>
  )
}
export function WorkshopList({ rows, error, retry }: ReturnType<typeof useWorkshops>) {
  if (!rows) return <Load error={error} retry={retry} />
  if (!rows.length)
    return (
      <div className="empty">
        <div>
          <h3>{t('ما في ورش قادمة حالياً')}</h3>
          <p>{t('انضم لمجموعة البيدر لتعرف عن الورش الجديدة أول بأول.')}</p>
          <a className="btn" href={group} {...external}>
            <FaWhatsapp />
            {t('انضم لمجموعة الواتساب')} <ArrowUpLeft size={18} />
          </a>
        </div>
        <img
          loading="lazy"
          src="/media/about-community720.webp"
          alt={t('ورشة تنسيق الزهور في البيدر')}
        />
      </div>
    )
  return (
    <div className="cards">
      {rows.map((w) => (
        <Link className="card" to="/workshops/$slug" params={{ slug: w.slug }} key={w.id}>
          <div className="cover">
            <img src={w.image} loading="lazy" alt="" />
            <span>{w.category}</span>
          </div>
          <div className="inline">
            <CalendarDays size={17} />
            {date(w.day)} · {hour(w.time)}
          </div>
          <h3 dir="auto">{w.title}</h3>
          <p dir="auto">{w.excerpt}</p>
          <div className="split">
            <Availability w={w} />
            <ArrowUpLeft />
          </div>
        </Link>
      ))}
    </div>
  )
}
export function Listing() {
  const state = useWorkshops(),
    [filter, set] = useState('')
  const categories = [...new Set(state.rows?.map((w) => w.category))]
  const current = categories.includes(filter) ? filter : ''
  return (
    <main className="wrap page">
      <h1>{t('ورش العمل')}</h1>
      {categories.length > 1 && (
        <div className="row filters">
          {['', ...categories].map((c) => (
            <button key={c} className="chip" aria-pressed={current === c} onClick={() => set(c)}>
              {c || t('الكل')}
            </button>
          ))}
        </div>
      )}
      <h2 className="unseen">{t('الورش القادمة')}</h2>
      <WorkshopList {...state} rows={state.rows?.filter((w) => !current || current === w.category)} />
    </main>
  )
}
export function PersonFields({ value }: { value?: { name: string; phone: string; email: string } }) {
  return (
    <>
      <label>
        {t('الاسم الكامل')}
        <input
          name="name"
          autoComplete="name"
          defaultValue={value?.name}
          required
          minLength={2}
          maxLength={100}
        />
      </label>
      <label>
        {t('رقم الهاتف')}
        <input
          type="tel"
          name="phone"
          autoComplete="tel"
          dir="ltr"
          defaultValue={value?.phone}
          required
          minLength={7}
          maxLength={30}
        />
      </label>
      <label>
        {t('البريد الإلكتروني')}
        <input
          type="email"
          name="email"
          autoComplete="email"
          dir="ltr"
          defaultValue={value?.email}
          required
          maxLength={255}
        />
      </label>
    </>
  )
}
function Outcome({ ok }: { ok: boolean }) {
  return (
    <svg className={'outcome ' + (ok ? 'yes' : 'no')} viewBox="0 0 100 100" aria-hidden="true">
      <circle className="halo" cx="50" cy="50" r="40" />
      <circle className="disc" cx="50" cy="50" r="40" />
      <circle className="ring" cx="50" cy="50" r="40" pathLength="1" />
      {ok ? (
        <path className="stroke" d="M32 51.5 45 64 69 38" pathLength="1" />
      ) : (
        <>
          <path className="stroke" d="M36 36 64 64" pathLength="1" />
          <path className="stroke second" d="M64 36 36 64" pathLength="1" />
        </>
      )}
    </svg>
  )
}
function Book({ w, refresh }: { w: Workshop; refresh: () => void }) {
  const [result, set] = useState<{ ok: boolean; text: string; invalid?: boolean; changed?: boolean }>(),
    [busy, pending] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    if (!form.checkValidity()) {
      const fields = [...form.querySelectorAll<HTMLInputElement>('input:invalid')].map((input) =>
        input.name === 'agreed' ? t('الموافقة على الشروط') : input.labels?.[0]?.textContent?.trim(),
      )
      set({
        ok: false,
        invalid: true,
        text: t('تأكّد من تعبئة هذه الخانات بشكل صحيح: ') + fields.join(english ? ', ' : t('، ')) + '.',
      })
      return
    }
    const data = new FormData(form)
    pending(true)
    try {
      await api('book', {
        ...Object.fromEntries(data),
        workshop_id: w.id,
        subscribed: data.has('subscribed'),
        agreed: data.has('agreed'),
      })
      form.reset()
      set({ ok: true, text: t('وصلنا حجزك، وفريق البيدر رح يتواصل معك قريباً.') })
    } catch (err) {
      // 409: the workshop filled up, ended, or already holds this booking.
      set({ ok: false, text: (err as Error).message, changed: (err as ApiError).status === 409 })
    } finally {
      pending(false)
    }
  }
  function close() {
    const update = result?.ok || result?.changed
    const invalid = result?.invalid
    set(undefined)
    if (update) refresh()
    // Once the popup is gone, point to the first field that needs fixing.
    if (invalid) setTimeout(() => formRef.current?.reportValidity())
  }
  return (
    <form ref={formRef} className="paper form" onSubmit={submit} noValidate>
      <h2>{w.completed ? t('ورشة منتهية') : w.remaining ? t('احجز مقعدك') : t('اكتمل العدد')}</h2>
      <Availability w={w} />
      {!w.completed && w.remaining > 0 ? (
        <>
          <PersonFields />
          <label className="check">
            <input type="checkbox" name="agreed" required />
            <span>
              {t('قرأت')}{' '}
              <Link to="/terms" target="_blank">
                {t('شروط الاستخدام')}
              </Link>{' '}
              {t('و')}
              <Link to="/privacy" target="_blank">
                {t('سياسة الخصوصية')}
              </Link>{' '}
              {t('وأوافق عليها، وإذا كان عمري أقل من 18 عاماً فمعي موافقة أحد الوالدين أو الوصي')}
            </span>
          </label>
          <label className="check">
            <input type="checkbox" name="subscribed" />
            {t(
              'أرغب بتلقّي أخبار البيدر والورش الجديدة عبر الهاتف أو البريد الإلكتروني (اختياري، ويمكن إلغاؤه في أي وقت)',
            )}
          </label>
          <p className="notice">
            {t(
              'يجمع البيدر هذه المعلومات لإدارة حجزك والتواصل معك. لست ملزماً قانوناً بتقديمها، لكن لا يمكن الحجز من دونها. يطّلع عليها فريق البيدر ومزوّدو خدمات الموقع، ويمكنك طلب الاطلاع عليها أو تصحيحها أو حذفها عبر',
            )}{' '}
            <a href="mailto:info@baydr.org">info@baydr.org</a>.
          </p>
          <button className="btn gold" disabled={busy}>
            {busy ? t('جارٍ الحجز…') : t('تأكيد الحجز')}
            <ArrowUpLeft />
          </button>
        </>
      ) : (
        <Link className="underline" to="/workshops">
          {t('تصفّح الورش القادمة')}
        </Link>
      )}
      {result && (
        <Dialog title={result.ok ? t('تم الحجز') : t('تعذّر الحجز')} close={close}>
          <Outcome ok={result.ok} />
          <p>{result.text}</p>
          <button type="button" className="btn" onClick={close}>
            {t('حسناً')}
          </button>
        </Dialog>
      )}
    </form>
  )
}
export function Detail({ slug }: { slug: string }) {
  const { rows, error, retry } = useWorkshops(slug)
  const w = rows?.[0]
  return (
    <main className="page wrap">
      <Link className="inline underline" to="/workshops">
        <ArrowRight size={18} />
        {t('كل الورش')}
      </Link>
      {!rows ? (
        <Load error={error} retry={retry} />
      ) : !w ? (
        <h1>{t('الورشة غير موجودة')}</h1>
      ) : (
        <div className="detail">
          <article>
            <h1 dir="auto">{w.title}</h1>
            <div className="row facts">
              <span>
                <CalendarDays />
                {date(w.day)}
              </span>
              <span>
                <Clock />
                {hour(w.time)} {t('إلى')} {hour(w.duration)}
              </span>
              <span>
                <UserRound />
                {t('مقدّم العرض ·')} {w.host}
              </span>
            </div>
            <img src={w.image} alt={w.category} />
            <p dir="auto">{w.description}</p>
          </article>
          <Book key={w.id} w={w} refresh={retry} />
        </div>
      )}
    </main>
  )
}
