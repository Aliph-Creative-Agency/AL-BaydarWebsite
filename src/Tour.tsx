import { t, direction } from './lang'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  ArrowDown,
  MoveHorizontal,
  Scan,
  X,
  LogOut,
  Projector,
  ArrowLeft,
  ArrowRight,
  Play,
  Square,
  Gauge,
  ZoomIn,
  ZoomOut,
  DoorOpen,
  Map as MapIcon,
} from 'lucide-react'
import { House, FloorPlan } from './House'
import {
  chapter,
  info,
  images,
  points,
  rooms,
  sharpImage,
  spherical,
  turn,
  type Room,
  type Target,
  type Scene,
} from './places'
import { download } from './download'
import { Dialog } from './common'

const labels = { ...rooms, ...info }
function isScene(id: Target): id is Scene {
  return id in images
}
// Frame the table above the navigation without moving its measured marker.
function arrival(id: Scene) {
  if (id === 'khabia') return { position: { yaw: 0.354, pitch: -0.27 }, zoom: rest(4) }
  if (id === 'ghars') return { position: { yaw: 0.04, pitch: -0.2 }, zoom: rest(4) }
  if (id === 'hasad') return { position: { yaw: 0.4, pitch: -0.05 }, zoom: rest() }
  return { position: { yaw: 0, pitch: 0 }, zoom: rest() }
}
// A very wide lens shrinks the middle and smears the edges, so only upright screens use one.
function rest(upright = 12) {
  return innerWidth > innerHeight ? 29 : upright
}
const album = [
  ['community', t('مجتمع يلتقي وينتمي')],
  ['guidance', t('معرفة تُشارك')],
  ['craft', t('أفكار تتحوّل إلى فعل')],
]
// How long the automatic tour stays at each stop.
const paces = { '0.75': 3700, '1': 2800, '1.5': 1900, '2': 1400 }
type Pace = keyof typeof paces
const small = matchMedia('(max-width: 740px), (pointer: coarse) and (max-height: 500px)')
function watch(changed: () => void) {
  small.addEventListener('change', changed)
  return () => small.removeEventListener('change', changed)
}
// Rooms with their own photograph. The office is reached from its door or the model.
const scenes = Object.keys(images) as Scene[]
// Visit stops in one sweep around the room, so the camera never doubles back.
function stops(id: Scene) {
  return points[id].filter(([id]) => id !== 'office').sort((a, b) => a[1] - b[1])
}
function PaceMenu({ pace, change }: { pace: Pace; change: (pace: Pace) => void }) {
  return (
    <label className="glass pace">
      <Gauge size={16} />
      {t('السرعة')}
      <select value={pace} onChange={(e) => change(e.target.value as Pace)}>
        {(['0.75', '1', '1.5', '2'] as const).map((p) => (
          <option key={p} value={p}>
            {p}×
          </option>
        ))}
      </select>
    </label>
  )
}
type Controls = {
  enter: (id?: Scene) => Promise<void>
  exit: () => void
  pullBack: (value: number) => void
  visit: (id: Target) => void
  slide: (index: number | null) => void
  zoom: (closer: boolean) => void
  guide: (step: number | null, stay?: number) => void
}
export default function Tour() {
  const track = useRef<HTMLElement>(null),
    mount = useRef<HTMLDivElement>(null),
    line = useRef<HTMLDivElement>(null)
  const controls = useRef<Controls | null>(null)
  const press = useRef({ x: 0, y: 0 })
  const [room, setRoom] = useState<Room>('hall'),
    [bubble, setBubble] = useState<Target>()
  const [side, setSide] = useState<'left' | 'right'>('left')
  const [ready, setReady] = useState(false),
    [explore, setExplore] = useState(false),
    [busy, setBusy] = useState(false)
  const [failed, fail] = useState(false),
    [attempt, retry] = useState(0)
  const [near, load] = useState(false)
  const [map, showMap] = useState(false)
  const phone = useSyncExternalStore(watch, () => small.matches)
  // The phone's list of rooms, and its hint until the first touch.
  const [list, showList] = useState(false)
  const [hint, showHint] = useState(true)
  const [slide, setSlide] = useState<number | null>(null)
  const [step, setStep] = useState<number | null>(null)
  const [pace, setPace] = useState<Pace>('1')
  const stay = useRef(paces[pace])
  stay.current = paces[pace]
  const stop = step === null || !isScene(room) ? null : stops(room)[step]?.[0]
  useEffect(() => {
    if (step === null || !isScene(room)) return
    controls.current?.guide(step, stay.current)
  }, [step, room])
  // Release the camera only when the tour ends, never between two stops.
  const touring = step !== null
  useEffect(() => {
    if (touring) return () => controls.current?.guide(null)
  }, [touring])
  // Kept apart from the camera so changing speed never restarts the current stop's movement.
  useEffect(() => {
    if (step === null || !isScene(room)) return
    const timer = setTimeout(() => setStep(step + 1 < stops(room).length ? step + 1 : null), paces[pace])
    return () => clearTimeout(timer)
  }, [step, room, pace])
  const [initialized, setInitialized] = useState(false)
  // Share of the sharp image that has arrived, or null when nothing is loading.
  const [quality, setQuality] = useState<number | null>(null)
  useEffect(() => {
    if (initialized) controls.current?.slide(slide)
  }, [slide, initialized])
  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          load(true)
          io.disconnect()
        }
      },
      { rootMargin: '1100px' },
    )
    io.observe(track.current!)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!near) return
    let dead = false,
      free = false,
      loading = false,
      scene: Scene = 'hall',
      progress = 0
    let dispose = () => {}
    async function init() {
      const [{ Viewer, events, SYSTEM }, { MarkersPlugin }, { gsap }, { ScrollTrigger }, { projector }] =
        await Promise.all([
          import('@photo-sphere-viewer/core'),
          import('@photo-sphere-viewer/markers-plugin'),
          import('gsap'),
          import('gsap/ScrollTrigger'),
          import('./projector'),
          import('@photo-sphere-viewer/core/index.css'),
          import('@photo-sphere-viewer/markers-plugin/index.css'),
        ])
      if (dead) return
      gsap.registerPlugin(ScrollTrigger)
      const effects = projector()
      const viewer = new Viewer({
        adapter: effects.adapter,
        container: mount.current!,
        panorama: '/media/' + images.hall,
        navbar: false,
        mousemove: false,
        mousewheel: false,
        touchmoveTwoFingers: true,
        // Close enough to read the room signs in the photographs.
        minFov: 15,
        defaultZoomLvl: rest(),
        plugins: [MarkersPlugin],
        lang: { twoFingers: t('استخدم إصبعين للتحريك'), loadError: t('تعذّر تحميل الصورة') },
      })
      const markers =
        viewer.getPlugin<import('@photo-sphere-viewer/markers-plugin').MarkersPlugin>(MarkersPlugin)
      const reduce = matchMedia('(prefers-reduced-motion: reduce)')
      let trigger: ReturnType<typeof ScrollTrigger.create> | undefined
      const sharpened = new Map<Scene, { url: string; width: number }>()
      let fetching: AbortController | undefined,
        gliding: object | undefined,
        lifted = false,
        moved = 0
      // The fragment keeps the original name, which the projector looks for.
      const source = (id: Scene) => sharpened.get(id)?.url ?? '/media/' + images[id]
      async function sharpen(id: Scene) {
        fetching?.abort()
        const { width, path } = sharpImage(id, SYSTEM.maxTextureWidth, free)
        const { connection } = navigator as {
          connection?: { saveData?: boolean; effectiveType?: string }
        }
        if (
          (sharpened.get(id)?.width ?? 0) >= width ||
          connection?.saveData ||
          /2g/.test(connection?.effectiveType || '')
        ) {
          setQuality(null)
          return
        }
        const task = (fetching = new AbortController())
        const current = () => !dead && fetching === task && scene === id
        setQuality(0)
        try {
          const blob = await download('/media/' + path, task.signal, (part) => {
            if (current()) setQuality(part)
          })
          if (!current()) return
          const url = URL.createObjectURL(blob) + '#' + images[id]
          const image = new Image()
          image.src = url
          try {
            await image.decode()
          } catch (error) {
            URL.revokeObjectURL(url)
            throw error
          }
          // Swap only while the view rests, so the upload never interrupts a movement.
          while (current() && (loading || gliding || lifted || performance.now() - moved < 220))
            await new Promise((done) => setTimeout(done, 90))
          if (!current()) {
            URL.revokeObjectURL(url)
            return
          }
          const previous = sharpened.get(id)
          sharpened.set(id, { url, width })
          await viewer.setPanorama(url, { transition: false, showLoader: false })
          if (previous) URL.revokeObjectURL(previous.url)
        } catch {
          // The light image stays in place.
        } finally {
          if (!dead && fetching === task) setQuality(null)
        }
      }
      function glide(options: Parameters<typeof viewer.animate>[0]) {
        const token = (gliding = {})
        void viewer.animate(options).then(() => {
          if (gliding === token) gliding = undefined
        })
      }
      function draw() {
        if (dead || free) return
        moved = performance.now()
        const yaw = turn * progress
        viewer.rotate({ yaw, pitch: 0 })
        setRoom(chapter(yaw))
        setReady(progress >= 1)
        if (line.current) line.current.style.transform = 'scaleX(' + progress + ')'
      }
      function start() {
        trigger?.kill()
        if (reduce.matches) {
          progress = 1
          draw()
          return
        }
        trigger = ScrollTrigger.create({
          trigger: track.current!,
          start: 'top top',
          end: 'bottom bottom',
          onUpdate: (self) => {
            progress = Math.min(1, self.progress / 0.87)
            draw()
          },
        })
        progress = Math.min(1, trigger.progress / 0.87)
        draw()
      }
      function alignEntry() {
        const node = track.current!
        const top = node.getBoundingClientRect().top + scrollY
        window.scrollTo({
          top: top + Math.max(0, node.offsetHeight - innerHeight) * 0.93,
          behavior: 'instant',
        })
        progress = 1
      }
      function mark() {
        markers.setMarkers(
          points[scene].map(([id, x, y]) => ({
            id,
            position: spherical(x, y),
            html:
              '<button type="button" class="door" data-place="' +
              id +
              '" dir="' +
              direction +
              '"><span aria-hidden="true">' +
              (isScene(id) ? '↗' : 'i') +
              '</span>' +
              labels[id].title +
              '</button>',
            anchor: 'center center',
          })),
        )
      }
      async function visit(id: Target, fromMap = false) {
        if (!free || loading) return
        if (!isScene(id) || id === scene) {
          const marker = mount.current?.querySelector<HTMLElement>('[data-place="' + id + '"]')
          const rect = marker?.getBoundingClientRect()
          setSide(
            rect && rect.width && rect.left + rect.width / 2 < innerWidth * 0.46 ? 'right' : 'left',
          )
          setBubble(id)
          return
        }
        setBubble(undefined)
        setSlide(null)
        loading = true
        setBusy(true)
        markers.clearMarkers()
        try {
          const ok = await viewer.setPanorama(source(id), {
            ...arrival(id),
            transition: fromMap ? false : { speed: 500, rotation: !reduce.matches },
          })
          if (!dead && ok) {
            scene = id
            setRoom(id)
            mark()
            void sharpen(id)
          }
        } catch {
          if (!dead) fail(true)
        } finally {
          loading = false
          if (!dead) setBusy(false)
        }
      }
      // Ctrl with the wheel, or a trackpad pinch. The plain wheel still scrolls the page.
      function wheel(e: WheelEvent) {
        if (!free || !e.ctrlKey) return
        e.preventDefault()
        moved = performance.now()
        viewer.zoom(viewer.getZoomLevel() - e.deltaY * 0.12)
      }
      mount.current!.addEventListener('wheel', wheel, { passive: false })
      viewer.addEventListener(events.DoubleClickEvent.type, (e) => {
        const { data } = e as InstanceType<typeof events.DoubleClickEvent>
        if (!free || loading) return
        const close = viewer.getZoomLevel() > 70
        glide({ yaw: data.yaw, pitch: data.pitch, zoom: close ? rest() : 88, speed: 650 })
      })
      markers.addEventListener('select-marker', (e) => void visit(e.marker.id as Target))
      viewer.addEventListener(events.PanoramaErrorEvent.type, () => {
        if (!dead) {
          trigger?.kill()
          fail(true)
          setInitialized(false)
          setExplore(false)
        }
      })
      viewer.addEventListener(
        events.ReadyEvent.type,
        () => {
          if (dead) return
          start()
          setInitialized(true)
          void sharpen('hall')
          reduce.addEventListener('change', start)
          let home: { yaw: number; pitch: number; zoom: number } | undefined
          controls.current = {
            // Lift out of the room: the panorama curls into a globe while the camera
            // turns to look down on it, meeting the model's view from above.
            pullBack(value) {
              lifted = value > 0
              if (reduce.matches) return
              home ??= { ...viewer.getPosition(), zoom: viewer.getZoomLevel() }
              viewer.setOption('fisheye', value * 1.5)
              viewer.rotate({
                yaw: home.yaw + value * 0.7,
                pitch: home.pitch + (-1.1 - home.pitch) * value,
              })
              viewer.zoom(home.zoom * (1 - value))
              if (value === 0) home = undefined
            },
            guide(index, stay = paces['1']) {
              viewer.stopAnimation()
              if (index === null) {
                if (free && !loading) {
                  viewer.setOption('mousemove', true)
                  mark()
                }
                return
              }
              viewer.setOption('mousemove', false)
              markers.clearMarkers()
              const [, x, label, y = label] = stops(scene)[index]
              // The visitor starts this tour, so it always glides instead of cutting.
              // Reduced motion keeps the pan but leaves out the push-in.
              glide({
                ...spherical(x, y),
                zoom: reduce.matches ? viewer.getZoomLevel() : 42,
                speed: stay * 0.6,
                easing: 'inOutSine',
              })
            },
            async slide(index) {
              if (index !== null) {
                markers.clearMarkers()
                const pose = { yaw: -0.018, pitch: 0.095, zoom: window.innerWidth < 700 ? 42 : 61 }
                if (reduce.matches) {
                  viewer.rotate(pose)
                  viewer.zoom(pose.zoom)
                } else glide({ ...pose, speed: 620 })
              } else if (free && !loading) {
                viewer.stopAnimation()
                viewer.zoom(rest())
                mark()
              }
              try {
                await effects.project(
                  index === null ? null : '/media/about-' + album[index][0] + '720.webp',
                )
                if (!dead) viewer.needsUpdate()
              } catch {
                if (!dead) {
                  setSlide(null)
                  setBubble('screen')
                }
              }
            },
            async enter(id) {
              if (progress < 1 && !id) return
              free = true
              if (id) {
                if (!reduce.matches) home = { ...arrival(id).position, zoom: arrival(id).zoom }
                alignEntry()
                if (scene === id) {
                  const pose = arrival(id)
                  viewer.rotate(pose.position)
                  viewer.zoom(pose.zoom)
                }
              }
              setExplore(true)
              // Once inside a room on a phone, one finger looks around. The exit button is always there.
              viewer.setOption('touchmoveTwoFingers', !small.matches)
              viewer.setOption('mousemove', true)
              mark()
              if (id && scene !== id) await visit(id, true)
              else void sharpen(scene)
            },
            async exit() {
              if (loading || !free) return
              // The page remains scrollable during exploration. Return to the
              // completed turn even if scrolling moved the track under the viewer.
              if (progress < 1 && !reduce.matches) alignEntry()
              home = undefined
              free = false
              setExplore(false)
              setStep(null)
              setSlide(null)
              viewer.stopAnimation()
              viewer.zoom(rest())
              setBubble(undefined)
              markers.clearMarkers()
              viewer.setOption('mousemove', false)
              if (scene !== 'hall') {
                scene = 'hall'
                setBusy(true)
                try {
                  await viewer.setPanorama(source('hall'), { transition: false })
                  void sharpen('hall')
                } catch {
                  if (!dead) fail(true)
                } finally {
                  if (!dead) setBusy(false)
                }
              }
              draw()
            },
            zoom(closer) {
              if (!free || loading) return
              // Equal steps of magnification, from the full 90 degree lens down to 15.
              const lens = (90 - viewer.getZoomLevel() * 0.75) * (closer ? 0.62 : 1 / 0.62)
              glide({ zoom: Math.min(100, Math.max(0, (90 - lens) / 0.75)), speed: 350 })
            },
            visit,
          }
        },
        { once: true },
      )
      dispose = () => {
        controls.current = null
        reduce.removeEventListener('change', start)
        trigger?.kill()
        fetching?.abort()
        mount.current?.removeEventListener('wheel', wheel)
        effects.dispose()
        viewer.destroy()
        sharpened.forEach(({ url }) => URL.revokeObjectURL(url))
      }
    }
    init().catch(() => {
      if (!dead) fail(true)
    })
    return () => {
      dead = true
      dispose()
    }
  }, [near, attempt])
  const place = rooms[room]
  function openMap() {
    setBubble(undefined)
    setSlide(null)
    setStep(null)
    showMap(true)
  }
  function startGuide() {
    setBubble(undefined)
    setStep(0)
  }
  return (
    <section
      ref={track}
      id="community"
      className={'track ' + (failed ? 'failed' : '')}
      aria-label={t('مساحات البيدر')}
    >
      <div
        className={'stage ' + (explore ? 'free ' : '') + (phone ? 'phone' : '')}
        data-map={map || undefined}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && !map && !list)
            step !== null
              ? setStep(null)
              : slide !== null
                ? setSlide(null)
                : bubble
                  ? setBubble(undefined)
                  : controls.current?.exit()
        }}
      >
        <div
          className="sphere"
          ref={mount}
          dir="ltr"
          onPointerDownCapture={(e) => {
            press.current = { x: e.clientX, y: e.clientY }
            if (explore) showHint(false)
          }}
          onClickCapture={(e) => {
            // PSV coalesces fast successive selections. Preserve native button activation too.
            const id = (e.target as Element).closest<HTMLElement>('.door')?.dataset.place
            if (!id || !Object.hasOwn(labels, id)) return
            if (
              e.detail === 0 ||
              Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) < 7
            )
              controls.current?.visit(id as Target)
          }}
        />
        <div className="stageHead split">
          <h2>{phone && explore ? place.title : t('مساحات البيدر')}</h2>
          {explore ? (
            <button className="glass" disabled={busy} onClick={() => controls.current?.exit()}>
              <LogOut size={17} />
              {phone ? t('خروج') : t('خروج من الاستكشاف')}
            </button>
          ) : (
            <a className="glass" href="#workshops">
              {t('تخطَّ الجولة')} <ArrowDown size={17} />
            </a>
          )}
        </div>
        {initialized && !failed && !phone && <FloorPlan room={room} busy={busy} open={openMap} />}
        {map && (
          <House
            room={room}
            pullBack={(n) => controls.current?.pullBack(n)}
            close={() => showMap(false)}
            enter={async (id) => {
              await controls.current?.enter(id)
            }}
          />
        )}
        {failed ? (
          <div className="sceneCopy">
            <p>{t('تعذّر عرض الجولة على هذا الجهاز.')}</p>
            <button
              className="btn gold"
              onClick={() => {
                fail(false)
                setExplore(false)
                setReady(false)
                setBubble(undefined)
                retry((a) => a + 1)
              }}
            >
              {t('إعادة المحاولة')}
            </button>
          </div>
        ) : stop ? (
          <div className="roomNav guideCopy">
            <div key={stop} aria-live="polite">
              <h3>{labels[stop].title}</h3>
              <p>{labels[stop].text}</p>
            </div>
            <div className="row">
              <button className="glass" onClick={() => setStep(null)}>
                <Square size={15} />
                {t('إيقاف الجولة')}
              </button>
              {!phone && <PaceMenu pace={pace} change={setPace} />}
            </div>
          </div>
        ) : slide !== null ? (
          <div className="roomNav">
            <div className="row showControls">
              <button
                className="glass"
                aria-label={t('الصورة السابقة')}
                onClick={() => setSlide((slide + 2) % 3)}
              >
                <ArrowRight />
              </button>
              <strong aria-live="polite">{album[slide][1]}</strong>
              <button
                className="glass"
                aria-label={t('الصورة التالية')}
                onClick={() => setSlide((slide + 1) % 3)}
              >
                <ArrowLeft />
              </button>
              <button className="glass" onClick={() => setSlide(null)}>
                <X size={18} />
                {t('إنهاء العرض')}
              </button>
            </div>
          </div>
        ) : explore ? (
          <>
            {phone ? (
              !bubble && (
                <div className="roomNav pocket">
                  {hint && <p>{t('حرّك إصبعك على الصورة لترى الغرفة')}</p>}
                  <div>
                    <button
                      className="glass"
                      disabled={busy}
                      aria-haspopup="dialog"
                      onClick={() => showList(true)}
                    >
                      <DoorOpen />
                      {t('اختر غرفة')}
                    </button>
                    <button
                      className="glass modelButton"
                      disabled={busy}
                      aria-haspopup="dialog"
                      onClick={openMap}
                    >
                      <MapIcon />
                      {t('خريطة المكان')}
                    </button>
                  </div>
                </div>
              )
            ) : (
              <>
                <div className="zoomer">
                  <button
                    className="glass"
                    aria-label={t('تقريب')}
                    title={t('تقريب')}
                    onClick={() => controls.current?.zoom(true)}
                  >
                    <ZoomIn size={20} />
                  </button>
                  <button
                    className="glass"
                    aria-label={t('إبعاد')}
                    title={t('إبعاد')}
                    onClick={() => controls.current?.zoom(false)}
                  >
                    <ZoomOut size={20} />
                  </button>
                </div>
                <div className="roomNav">
                  <div className="row guideRow">
                    <button disabled={busy} className="glass" onClick={startGuide}>
                      <Play size={16} />
                      {t('جولة قصيرة')}
                    </button>
                    <PaceMenu pace={pace} change={setPace} />
                    <span className="inline">
                      <MoveHorizontal />
                      {t('اسحب للتجوّل، واضغط مرتين للتقريب')}
                    </span>
                  </div>
                  <div className="row">
                    {scenes.map((id) => (
                      <button
                        className="glass"
                        disabled={busy}
                        aria-pressed={id === room}
                        key={id}
                        onClick={() => controls.current?.visit(id)}
                      >
                        {rooms[id].title}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
            {bubble && (
              <aside
                className="bubble"
                data-side={side}
                key={bubble}
                aria-live="polite"
                aria-label={labels[bubble].title}
              >
                <div className="split">
                  <h3>{labels[bubble].title}</h3>
                  <button
                    className="circle"
                    aria-label={t('إغلاق')}
                    onClick={() => setBubble(undefined)}
                  >
                    <X />
                  </button>
                </div>
                <p>{labels[bubble].text}</p>
                {bubble === 'screen' && (
                  <button
                    className="btn gold startShow"
                    onClick={() => {
                      setBubble(undefined)
                      setSlide(0)
                    }}
                  >
                    <Projector />
                    {t('اعرض صور البيدر')}
                  </button>
                )}
              </aside>
            )}
          </>
        ) : (
          <div className="sceneCopy">
            <div key={room}>
              <h3>{place.title}</h3>
              <strong>
                {place.type} · {place.lead}
              </strong>
              <p>{place.text}</p>
            </div>
            {ready ? (
              <button className="glass entry" disabled={busy} onClick={() => controls.current?.enter()}>
                <Scan />
                {t('اضغط للاستكشاف')}
              </button>
            ) : (
              <span className="inline">
                <ArrowDown size={18} />
                {t('مرّر للتجوّل بزاوية 360°')}
              </span>
            )}
          </div>
        )}
        {quality !== null && !failed && !map && (
          <div
            className="sharpening"
            role="progressbar"
            aria-label={t('تحميل الصورة بدقة عالية')}
            aria-valuenow={Math.round(quality * 100)}
          >
            <span>
              {t('جارٍ تحسين دقة الصورة')} <bdi>{Math.round(quality * 100)}%</bdi>
            </span>
            <i>
              <b style={{ transform: 'scaleX(' + quality + ')' }} />
            </i>
          </div>
        )}
        {list && (
          <Dialog title={t('اختر غرفة')} close={() => showList(false)}>
            <div className="roomList">
              {scenes.map((id) => (
                <button
                  key={id}
                  aria-current={id === room || undefined}
                  onClick={() => {
                    showList(false)
                    if (id !== room) controls.current?.visit(id)
                  }}
                >
                  <strong>{rooms[id].title}</strong>
                  <span>{rooms[id].type}</span>
                </button>
              ))}
            </div>
            <button
              className="btn"
              onClick={() => {
                showList(false)
                startGuide()
              }}
            >
              <Play size={18} />
              {t('جولة تلقائية في هذه الغرفة')}
            </button>
          </Dialog>
        )}
        <div className="progress" ref={line} />
      </div>
    </section>
  )
}
