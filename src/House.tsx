import { t } from './lang'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, RotateCw, Plus, Minus, Maximize, Scan, X, ArrowUpLeft } from 'lucide-react'
import { images, rooms, type Room, type Scene } from './places'
import type { createMap } from './mapScene'
import { Link } from '@tanstack/react-router'
import { external, instagram } from './common'
import { useWorkshops } from './api'
import { date } from './model'
import './house.css'

const loadMap = () => import('./mapScene')
// Progress of one overlapping part of the transition, eased at both ends.
function phase(value: number, from: number, to: number) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
// The miniature mirrors the cutaway from the entrance. Its highlighted room
// follows the 360° camera during the scroll sequence.
const footprints: Record<Room, [number, number, number]> = {
  hasad: [2, 2, 17],
  khabia: [2, 22, 17],
  hall: [24, 2, 37],
  office: [46, 2, 17],
  ghars: [46, 22, 17],
}

export function FloorPlan({ room, open, busy }: { room: Room; open: () => void; busy: boolean }) {
  const drag = useRef<number | null>(null)
  // Fetch the model ahead of time so opening it starts moving straight away.
  useEffect(() => {
    loadMap().catch(() => {})
  }, [])
  function release(button: HTMLButtonElement) {
    drag.current = null
    button.style.removeProperty('--pull')
  }
  return (
    <div className="tourTools">
      <button
        type="button"
        className="modelButton"
        disabled={busy}
        aria-haspopup="dialog"
        onClick={open}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0 || busy) return
          drag.current = e.clientY
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (drag.current === null || !e.isPrimary) return
          const dy = Math.max(0, e.clientY - drag.current)
          e.currentTarget.style.setProperty('--pull', Math.min(dy, 56) * 0.65 + 'px')
          if (dy > 48) {
            release(e.currentTarget)
            open()
          }
        }}
        onLostPointerCapture={(e) => release(e.currentTarget)}
      >
        <svg className="miniPlan" viewBox="0 0 68 41" aria-hidden="true">
          {Object.entries(footprints).map(([id, [x, y, h]]) => (
            <rect
              key={id}
              x={x}
              y={y}
              width="19"
              height={h}
              rx="2"
              className={id === room ? 'here' : ''}
            />
          ))}
          <circle
            cx={footprints[room][0] + 9.5}
            cy={footprints[room][1] + footprints[room][2] / 2}
            r="3"
          />
        </svg>
        <span>
          {t('مجسّم البيدر')}
          <small>{t('اسحب للأسفل أو اضغط')}</small>
        </span>
        <ChevronDown size={17} />
      </button>
    </div>
  )
}
// Follows the staff dashboard, so it never needs updating by hand.
function Latest() {
  const { rows, error } = useWorkshops()
  const next = rows
    ?.filter((w) => !w.completed && w.remaining > 0)
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))[0]
  if (next)
    return (
      <Link to="/workshops/$slug" params={{ slug: next.slug }}>
        <span>
          <small>
            {t('الورشة القادمة ·')} {date(next.day)}
          </small>
          {next.title}
        </span>
        <ArrowUpLeft size={17} />
      </Link>
    )
  if (!rows && !error) return null
  return (
    <a href={instagram} {...external}>
      <span>
        {rows && <small>{t('ما في ورش متاحة للحجز حالياً')}</small>}
        {t('تابع جديد البيدر على إنستغرام')}
      </span>
      <ArrowUpLeft size={17} />
    </a>
  )
}
export function House({
  room,
  enter,
  pullBack,
  close,
}: {
  room: Room
  enter: (id: Scene) => Promise<void>
  close: () => void
  pullBack: (n: number) => void
}) {
  const [selected, select] = useState(room)
  const box = useRef<HTMLDialogElement>(null),
    host = useRef<HTMLDivElement>(null)
  const map = useRef<ReturnType<typeof createMap> | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const origin = useRef(room)
  const moving = useRef(false)
  const frame = useRef(0)
  // 0 is inside the panorama, 1 is the settled model.
  const lift = useRef(0)

  function travel(id: Room, leaving: boolean) {
    const el = box.current
    if (!el) return
    cancelAnimationFrame(frame.current)
    // With reduced motion the two views only dissolve into each other.
    const gentle = matchMedia('(prefers-reduced-motion: reduce)').matches || !map.current
    const duration = gentle ? 550 : leaving ? 1500 : 1700
    let last = performance.now()
    el.dataset.motion = leaving ? 'leaving' : 'arriving'
    function tick(now: number) {
      if (!el?.isConnected) return
      // Cap each step so a slow frame, such as the model's first, cannot skip the movement.
      const step = Math.min(34, Math.max(0, now - last)) / duration
      last = now
      const s = (lift.current = Math.min(1, Math.max(0, lift.current + (leaving ? -step : step))))
      const approach = gentle ? 0 : 1 - phase(s, 0.26, 1)
      el.style.setProperty('--approach', String(approach))
      el.style.opacity = String(gentle ? phase(s, 0, 1) : phase(s, 0.3, 0.62))
      map.current?.approachRoom(id, approach)
      if (!gentle) pullBack(phase(s, 0, 0.62))
      if (s !== (leaving ? 0 : 1)) frame.current = requestAnimationFrame(tick)
      else if (leaving) close()
      else el.dataset.motion = 'ready'
    }
    tick(last)
  }
  async function leave(id?: Scene) {
    if (moving.current) return
    moving.current = true
    const el = box.current!
    el.setAttribute('aria-busy', 'true')
    if (id) await enter(id)
    travel(id ?? origin.current, true)
  }
  useEffect(() => {
    const el = box.current!
    el.showModal()
    el.dataset.motion = 'loading'
    let gone = false
    loadMap()
      .then(({ createMap }) => {
        if (gone) return
        map.current = createMap(host.current!, select, origin.current)
        travel(origin.current, false)
        setStatus('ready')
      })
      .catch(() => {
        if (!gone) {
          el.style.setProperty('--approach', '0')
          el.style.opacity = '1'
          lift.current = 1
          el.dataset.motion = 'ready'
          setStatus('error')
        }
      })
    return () => {
      gone = true
      cancelAnimationFrame(frame.current)
      map.current?.dispose()
      el.close()
    }
  }, [])
  useEffect(() => {
    map.current?.update(selected)
  }, [selected, status])
  const place = rooms[selected]
  return (
    <dialog
      ref={box}
      aria-label={t('مجسّم البيدر')}
      className="house"
      onCancel={(e) => {
        e.preventDefault()
        void leave()
      }}
    >
      <div className="houseBody">
        <div className="houseBar">
          <h2>{t('مجسّم البيدر')}</h2>
          <button className="circle" aria-label={t('إغلاق المجسّم')} onClick={() => void leave()}>
            <X />
          </button>
        </div>
        <div className="modelWrap">
          <div ref={host} className="model" hidden={status === 'error'}>
            {(Object.keys(rooms) as Room[]).map((id) => (
              <button
                key={id}
                className="pin"
                data-pin={id}
                aria-pressed={selected === id}
                onClick={() => select(id)}
              >
                {rooms[id].title}
              </button>
            ))}
          </div>
          {status !== 'ready' && (
            <p className="modelMessage" role="status">
              {status === 'loading'
                ? t('جارٍ تجهيز المجسّم…')
                : t('تعذّر عرض المجسّم. اختر مساحة من القائمة.')}
            </p>
          )}
          <div className="modelTools" hidden={status === 'error'}>
            {(
              [
                ['rotate', t('تدوير'), RotateCw],
                ['plus', t('تكبير'), Plus],
                ['minus', t('تصغير'), Minus],
                ['reset', t('إعادة ضبط المنظور'), Maximize],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                title={label}
                aria-label={label}
                onClick={() => map.current?.control(key)}
              >
                <Icon size={19} />
              </button>
            ))}
          </div>
          <small>{t('تصوّر تقريبي للمكان · اسحب لتدوير المجسّم')}</small>
        </div>
        <aside className="roomCard">
          <select
            aria-label={t('اختر مساحة')}
            value={selected}
            onChange={(e) => select(e.target.value as Room)}
          >
            {Object.entries(rooms).map(([id, r]) => (
              <option key={id} value={id}>
                {r.title}
              </option>
            ))}
          </select>
          <div aria-live="polite" className="roomText" key={selected}>
            <h3>{place.type}</h3>
            <strong>{place.lead}</strong>
            <p>{place.text}</p>
          </div>
          {selected in images ? (
            <button className="btn gold" onClick={() => void leave(selected as Scene)}>
              <Scan size={20} />
              {t('ادخل بزاوية 360°')}
            </button>
          ) : (
            <small>{t('الجولة المصوّرة غير متاحة لهذه الغرفة بعد.')}</small>
          )}
          <Latest />
        </aside>
      </div>
    </dialog>
  )
}
