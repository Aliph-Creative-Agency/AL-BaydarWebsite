import { useState, useEffect, type FormEvent } from 'react'
import {
  Mail,
  Users,
  KeyRound,
  LogOut,
  Plus,
  ArrowRight,
  Trash2,
  Pencil,
  Download,
  Check,
  RotateCcw,
} from 'lucide-react'
import { Dialog, Mark } from './common'
import { api, ApiError } from './api'
import { PersonFields } from './workshops'
import { statusLabels, type Booking, type Workshop, type Dashboard, type Contact } from './model'
import './admin.css'

type Panel = 'workshops' | 'completed' | 'bookings' | 'contacts'
const titles = {
  workshops: 'الورش النشطة',
  completed: 'الورش المنتهية',
  bookings: 'الحجوزات',
  contacts: 'جهات الاتصال',
}
type Execute = (task: () => Promise<unknown>, success?: string) => Promise<void>
type Modal = 'requests' | 'team' | 'password' | 'create' | Workshop | Booking
type Props = { data: Dashboard; execute: Execute; open: (dialog: Modal) => void; busy: boolean }
function credentials(form: HTMLFormElement) {
  const fields = Object.fromEntries(new FormData(form))
  if (fields.confirm !== undefined && fields.password !== fields.confirm)
    throw new Error('كلمتا المرور غير متطابقتين.')
  return fields
}
function PasswordFields() {
  return (
    <>
      <label>
        كلمة المرور الجديدة
        <input
          type="password"
          required
          autoComplete="new-password"
          minLength={8}
          name="password"
          placeholder="٨ أحرف على الأقل"
        />
      </label>
      <label>
        تأكيد كلمة المرور
        <input type="password" autoComplete="new-password" name="confirm" required minLength={8} />
      </label>
    </>
  )
}
function SignIn({
  execute,
  busy,
  error,
  message,
}: {
  execute: Execute
  busy: boolean
  error: string
  message: string
}) {
  const [signup, set] = useState(false)
  const [notice, show] = useState('')
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    show('')
    void execute(async () => {
      const values = credentials(form)
      if (signup) {
        await api('register', values)
        set(false)
        show('تم إرسال الطلب. يمكنك تسجيل الدخول بعد موافقة الإدارة.')
        return 'registered'
      } else await api('login', values)
    })
  }
  return (
    <main className="login">
      <form className="form paper" key={String(signup)} onSubmit={submit}>
        <Mark />
        <h1>{signup ? 'إنشاء حساب عامل' : 'دخول الفريق'}</h1>
        {signup && (
          <div className="pair">
            <label>
              الاسم الأول
              <input required name="first_name" maxLength={50} />
            </label>
            <label>
              اسم العائلة
              <input name="last_name" required maxLength={50} />
            </label>
          </div>
        )}
        <label>
          اسم المستخدم
          <input
            required
            dir="ltr"
            name="username"
            autoComplete="username"
            minLength={signup ? 3 : 1}
            maxLength={signup ? 40 : 100}
            pattern={signup ? '[a-zA-Z0-9._\\-]+' : undefined}
          />
        </label>
        {signup ? (
          <>
            <small>حروف إنجليزية وأرقام ونقطة أو شرطة عادية أو سفلية</small>
            <PasswordFields />
          </>
        ) : (
          <label>
            كلمة المرور
            <input type="password" name="password" autoComplete="current-password" required />
          </label>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {(notice || message) && <p role="status">{notice || message}</p>}
        <button className="btn" disabled={busy}>
          {signup ? 'إرسال الطلب' : 'تسجيل الدخول'}
        </button>
        <button
          type="button"
          onClick={() => {
            set(!signup)
            show('')
          }}
        >
          {signup ? 'العودة لتسجيل الدخول' : 'عامل جديد؟ إنشاء حساب'}
        </button>
      </form>
    </main>
  )
}
function Editor({ w }: { w?: Workshop }) {
  return (
    <>
      <label>
        عنوان الورشة
        <input required name="title" defaultValue={w?.title} maxLength={200} />
      </label>
      <div className="pair">
        <label>
          التصنيف
          <input required name="category" defaultValue={w?.category} />
        </label>
        <label>
          مقدّم العرض
          <input name="host" required defaultValue={w?.host} />
        </label>
        <label>
          التاريخ
          <input type="date" name="day" required defaultValue={w?.day} />
        </label>
        <label>
          السعة
          <input
            type="number"
            min={w?.reserved || 0}
            name="capacity"
            required
            defaultValue={w?.capacity}
          />
        </label>
        <label>
          وقت البداية
          <input type="time" name="time" required defaultValue={w?.time} />
        </label>
        <label>
          وقت الانتهاء
          <input type="time" name="duration" required defaultValue={w?.duration} />
        </label>
      </div>
      <label>
        نبذة قصيرة
        <textarea required maxLength={600} name="excerpt" defaultValue={w?.excerpt} />
      </label>
      <label>
        الوصف
        <textarea rows={4} required name="description" defaultValue={w?.description} />
      </label>
      <label>
        رابط مختصر (اختياري)
        <input dir="ltr" name="slug" defaultValue={w?.slug} />
      </label>
      <label>
        الصورة
        <select name="image_key" defaultValue={w?.image_key || 'coffee'}>
          {w?.image_key?.startsWith('uploads/') && <option value={w.image_key}>الصورة الحالية</option>}
          <option value="coffee">القهوة</option>
          <option value="calligraphy">الخط</option>
          <option value="photography">التصوير</option>
        </select>
      </label>
      <label>
        رفع صورة بديلة
        <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" />
      </label>
      <small>
        JPEG، PNG، WebP · يفضّل <bdi>1600 × 1200</bdi> بكسل بنسبة <bdi>4:3</bdi> · حد أقصى 5 MB
      </small>
    </>
  )
}
function EditDialog({
  modal,
  data,
  execute,
  busy,
  close,
  error,
}: Props & { modal: Modal; close: () => void; error: string }) {
  const side = modal === 'team' || modal === 'requests'
  const w = typeof modal === 'object' && 'slug' in modal ? modal : undefined
  const booking = typeof modal === 'object' && 'workshop_id' in modal ? modal : undefined
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    void execute(async () => {
      if (modal === 'password') return api('password', credentials(form))
      const fd = new FormData(form)
      if (booking)
        return api('manage', { action: 'edit', id: booking.id, person: Object.fromEntries(fd) })
      const photo = fd.get('photo') as File
      fd.delete('photo')
      if (String(fd.get('duration')) <= String(fd.get('time')))
        throw new Error('وقت الانتهاء يجب أن يكون بعد البداية.')
      if (photo.size > 5 * 1024 * 1024) throw new Error('حجم الصورة أكبر من 5 MB.')
      if (photo.size) fd.set('image_key', (await api<{ path: string }>('upload', photo)).path)
      await api('manage', {
        action: 'save',
        workshop: { ...Object.fromEntries(fd), capacity: Number(fd.get('capacity')), id: w?.id },
      })
    }, 'تم الحفظ')
  }
  const workers = data.team.filter((s) => s.status === (modal === 'team' ? 'approved' : 'pending'))
  return (
    <Dialog
      side={side}
      title={
        modal === 'team'
          ? 'فريق العمل'
          : modal === 'requests'
            ? 'طلبات الانضمام'
            : modal === 'password'
              ? 'تغيير كلمة المرور'
              : booking
                ? 'تعديل الحجز'
                : w
                  ? 'تعديل الورشة'
                  : 'إضافة ورشة'
      }
      close={close}
    >
      {side ? (
        <>
          {workers.length === 0 && <p>القائمة فارغة.</p>}
          {workers.map((s) => (
            <div className="split staffRow" key={s.id}>
              <div>
                {s.first_name} {s.last_name}
                <br />
                <bdi>{s.username}</bdi>
              </div>
              <div className="row">
                {modal === 'requests' && (
                  <button
                    disabled={busy}
                    className="chip"
                    onClick={() =>
                      void execute(() => api('manage', { action: 'approve', id: s.id }), 'تمت الموافقة')
                    }
                  >
                    موافقة
                  </button>
                )}
                <button
                  disabled={busy}
                  className="error"
                  onClick={() => {
                    if (confirm(modal === 'team' ? 'إزالة العامل من الفريق؟' : 'رفض هذا الطلب؟'))
                      void execute(
                        () =>
                          api('manage', { action: modal === 'team' ? 'remove' : 'reject', id: s.id }),
                        'تم التحديث',
                      )
                  }}
                >
                  {modal === 'team' ? 'إزالة' : 'رفض'}
                </button>
              </div>
            </div>
          ))}
        </>
      ) : (
        <form onSubmit={submit} className="form">
          {booking ? (
            <>
              <PersonFields value={booking} />
              {booking.contact_id && <small>سيتم تحديث جهة الاتصال وجميع حجوزاتها.</small>}
            </>
          ) : modal === 'password' ? (
            <>
              <label>
                كلمة المرور الحالية
                <input required type="password" autoComplete="current-password" name="current" />
              </label>
              <PasswordFields />
            </>
          ) : (
            <Editor w={w} />
          )}
          <button className="btn" disabled={busy}>
            {busy ? 'جارٍ الحفظ…' : 'حفظ التغييرات'}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </Dialog>
  )
}
type Item = Workshop | Booking | Contact
async function exportRows(title: string, headers: string[], rows: string[][]) {
  const { default: Excel } = await import('exceljs')
  const book = new Excel.Workbook(),
    sheet = book.addWorksheet(title, { views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }] })
  sheet.addRow(headers)
  sheet.addRows(rows)
  sheet.getRow(1).font = { bold: true }
  sheet.columns.forEach((col) => (col.width = 27))
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([await book.xlsx.writeBuffer()], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  )
  link.download = title + '.xlsx'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
function Section({ data, execute, open, busy, kind, all }: Props & { kind: Panel; all: boolean }) {
  const [q, search] = useState(''),
    [wid, filter] = useState(''),
    [only, toggle] = useState(false),
    [selected, select] = useState<string[]>([])
  const isContact = kind === 'contacts',
    isBooking = kind === 'bookings'
  const table = isBooking ? 'workshop_bookings' : isContact ? 'contacts' : 'workshops'
  const names = new Map(data.workshops.map((w) => [w.id, w.title]))
  const linked = new Map<string, Set<string>>()
  for (const b of data.bookings)
    if (b.contact_id) {
      const set = linked.get(b.contact_id) || new Set<string>()
      set.add(names.get(b.workshop_id) || 'غير متاح')
      linked.set(b.contact_id, set)
    }
  const matches = (s: string) => s.toLowerCase().includes(q.toLowerCase().trim())
  const rows: Item[] = isBooking
    ? data.bookings.filter((b) => !wid || b.workshop_id === wid)
    : isContact
      ? data.contacts.filter(
          (c) => (!only || c.subscribed) && matches(c.name + ' ' + c.email + ' ' + c.phone),
        )
      : data.workshops.filter((w) => w.completed === (kind === 'completed') && matches(w.title))
  const visible = all ? rows : rows.slice(0, 5)
  const checked = visible.filter((item) => selected.includes(item.id)).map((i) => i.id)
  const headers = isBooking
    ? ['الاسم', 'الهاتف', 'البريد الإلكتروني', 'الورشة', 'الحالة', 'تاريخ الحجز']
    : isContact
      ? ['الاسم', 'الهاتف', 'البريد الإلكتروني', 'الورش', 'الاشتراك']
      : ['الورشة', 'الموعد', 'مقدّم العرض', 'التصنيف', 'الحجوزات', 'السعة']
  function values(item: Item) {
    if ('slug' in item)
      return [
        item.title,
        item.day + ' ' + item.time + ' إلى ' + item.duration,
        item.host,
        item.category,
        String(item.reserved),
        String(item.capacity),
      ]
    const start = [item.name, item.phone, item.email]
    return 'status' in item
      ? [
          ...start,
          names.get(item.workshop_id) || 'غير متاح',
          statusLabels[item.status],
          new Date(item.created_at).toLocaleDateString('ar-PS', { timeZone: 'Asia/Jerusalem' }),
        ]
      : [
          ...start,
          Array.from(linked.get(item.id) || []).join('، '),
          item.subscribed ? 'مشترك' : 'غير مشترك',
        ]
  }
  function mutate(command: unknown) {
    void execute(() => api('manage', command), 'تم التحديث')
  }
  function remove(ids: string[]) {
    if (
      confirm(
        'تأكيد حذف ' +
          ids.length +
          ' من ' +
          titles[kind] +
          '؟ ' +
          (isBooking ? '' : 'سيتم حذف كل الحجوزات المرتبطة أيضاً.'),
      )
    ) {
      mutate({ action: 'delete', table, ids })
      select([])
    }
  }
  return (
    <section className="records">
      <div className="split">
        <h2>{titles[kind]}</h2>
        {!all && (
          <a className="underline" href={'/admin?view=' + kind}>
            عرض الكل ({rows.length})
          </a>
        )}
      </div>
      <div className="split tools">
        <div className="row">
          {isBooking ? (
            <select
              aria-label="الورشة"
              value={wid}
              onChange={(e) => {
                filter(e.target.value)
                select([])
              }}
            >
              <option value="">كل الورش</option>
              {data.workshops.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="search"
              placeholder={isContact ? 'الاسم، الهاتف أو البريد' : 'ابحث بعنوان الورشة'}
              aria-label={'بحث في ' + titles[kind]}
              value={q}
              onChange={(e) => {
                search(e.target.value)
                select([])
              }}
            />
          )}
          {isContact && (
            <label className="check">
              <input
                type="checkbox"
                checked={only}
                onChange={(e) => {
                  toggle(e.target.checked)
                  select([])
                }}
              />
              المشتركون فقط
            </label>
          )}
        </div>
        <div className="row">
          {checked.length > 0 && (
            <button className="error inline" disabled={busy} onClick={() => remove(checked)}>
              <Trash2 />
              حذف المحدد ({checked.length})
            </button>
          )}
          <button
            className="chip inline"
            disabled={!rows.length}
            onClick={() =>
              void exportRows(titles[kind], headers, rows.map(values)).catch(() =>
                alert('تعذّر تصدير الملف. حاول مجددًا.'),
              )
            }
          >
            <Download size={16} />
            Excel
          </button>
        </div>
      </div>
      {visible.length === 0 ? (
        <p>لا توجد نتائج.</p>
      ) : (
        <div className="scrollTable">
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    aria-label="تحديد الكل"
                    type="checkbox"
                    checked={checked.length === visible.length}
                    onChange={(e) => select(e.target.checked ? visible.map((v) => v.id) : [])}
                  />
                </th>
                {headers.map((label) => (
                  <th key={label}>{label}</th>
                ))}
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => {
                const id = item.id
                const courses = Array.from(linked.get(id) || [])
                return (
                  <tr key={id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={'تحديد ' + ('title' in item ? item.title : item.name)}
                        checked={checked.includes(id)}
                        onChange={(e) =>
                          select(e.target.checked ? [...checked, id] : checked.filter((c) => c !== id))
                        }
                      />
                    </td>
                    {values(item).map((value, i) => (
                      <td key={i}>
                        {'status' in item && i === 4 ? (
                          <select
                            aria-label="حالة الحجز"
                            disabled={busy}
                            className={item.status}
                            value={item.status}
                            onChange={(e) => mutate({ action: 'status', id, status: e.target.value })}
                          >
                            {Object.entries(statusLabels).map(([key, label]) => (
                              <option value={key} key={key}>
                                {label}
                              </option>
                            ))}
                          </select>
                        ) : 'subscribed' in item && i === 4 ? (
                          <label className="check">
                            <input
                              type="checkbox"
                              disabled={busy}
                              checked={item.subscribed}
                              onChange={(e) =>
                                mutate({ action: 'subscribe', id, subscribed: e.target.checked })
                              }
                            />
                            {value}
                          </label>
                        ) : isContact && i === 3 ? (
                          courses.length > 1 ? (
                            <details>
                              <summary>{courses.length} ورش</summary>
                              {value}
                            </details>
                          ) : value ? (
                            <span className="chip">{value}</span>
                          ) : (
                            'غير متاح'
                          )
                        ) : (
                          <bdi>{value}</bdi>
                        )}
                      </td>
                    ))}
                    <td>
                      <div className="row actions">
                        {'slug' in item && (
                          <button
                            disabled={busy}
                            type="button"
                            aria-label={item.completed ? 'إعادة تفعيل' : 'إنهاء الورشة'}
                            title={item.completed ? 'إعادة تفعيل' : 'إنهاء الورشة'}
                            onClick={() => {
                              if (item.completed || confirm('إنهاء الورشة وإخفاؤها من القائمة العامة؟'))
                                mutate({ action: 'complete', id, completed: !item.completed })
                            }}
                          >
                            {item.completed ? <RotateCcw /> : <Check />}
                          </button>
                        )}
                        {!('subscribed' in item) && (
                          <button aria-label="تعديل" onClick={() => open(item)}>
                            <Pencil />
                          </button>
                        )}
                        <button
                          className="error"
                          disabled={busy}
                          aria-label="حذف"
                          onClick={() => remove([id])}
                        >
                          <Trash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
export default function Admin() {
  const [data, set] = useState<Dashboard>(),
    [modal, open] = useState<Modal>(),
    [busy, wait] = useState(true),
    [error, warn] = useState(''),
    [message, tell] = useState('')
  const view = new URLSearchParams(location.search).get('view') as Panel | null
  const full = view && Object.hasOwn(titles, view) ? view : null
  async function refresh() {
    set(await api<Dashboard>('dashboard', {}))
  }
  useEffect(() => {
    api<{ active: boolean }>('session')
      .then((s) => {
        if (s.active) return refresh()
      })
      .catch((e) => {
        if (e.status !== 401) warn(e.message)
      })
      .finally(() => wait(false))
  }, [])
  const execute: Execute = async (task, success) => {
    wait(true)
    warn('')
    tell('')
    try {
      const action = await task()
      if (action === 'registered') return
      await refresh()
      open(undefined)
      tell(success || '')
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        set(undefined)
        open(undefined)
        if (!data && e.message.includes('سجّل الدخول')) return
      }
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }
  if (!data) return <SignIn {...{ execute, busy, error, message }} />
  const props = {
    data,
    execute,
    busy,
    open: (m: Modal) => {
      warn('')
      open(m)
    },
  }
  return (
    <main className="admin">
      <div className="split adminTop">
        <div className="row">
          <Mark />
          <b>{data.me.first_name || data.me.username}</b>
        </div>
        <div className="row">
          {data.me.role === 'admin' && (
            <>
              <button className="inline" onClick={() => props.open('requests')}>
                <Mail />
                الطلبات ({data.team.filter((s) => s.status === 'pending').length})
              </button>
              <button className="inline" onClick={() => props.open('team')}>
                <Users />
                الفريق
              </button>
            </>
          )}
          <button className="inline" onClick={() => props.open('password')}>
            <KeyRound />
            كلمة المرور
          </button>
          <button
            className="inline"
            onClick={async () => {
              try {
                await api('logout', {})
                set(undefined)
                tell('')
                warn('')
              } catch (e) {
                warn((e as Error).message)
              }
            }}
          >
            <LogOut />
            خروج
          </button>
        </div>
      </div>
      <div className="split adminHeading">
        {full ? (
          <a href="/admin" className="inline">
            <ArrowRight />
            لوحة الإدارة
          </a>
        ) : (
          <h1>لوحة الإدارة</h1>
        )}
        <button className="btn" onClick={() => props.open('create')}>
          <Plus />
          إضافة ورشة
        </button>
      </div>
      {error && !modal && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {(full ? [full] : (Object.keys(titles) as Panel[])).map((kind) => (
        <Section key={kind} kind={kind} all={!!full} {...props} />
      ))}
      {modal && (
        <EditDialog
          {...props}
          modal={modal}
          close={() => {
            if (!busy) {
              open(undefined)
              warn('')
            }
          }}
          error={error}
        />
      )}
    </main>
  )
}
