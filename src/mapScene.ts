import * as T from 'three'
import { buildHouse, centers, names } from './architecture'
import type { Room } from './places'

export function createMap(host: HTMLElement, select: (r: Room) => void, initial: Room) {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 120)
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const canvas = renderer.domElement
  host.prepend(canvas)
  buildHouse(scene)
  const ambient = new T.HemisphereLight(0xfff6ea, 0xa68769, 1.86)
  const sun = new T.DirectionalLight(0xffebc6, 2.1)
  sun.position.set(-7, 14, 5)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -12,
    right: 12,
    top: 12,
    bottom: -12,
    near: 0.1,
    far: 45,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.normalBias = 0.025
  sun.shadow.bias = -0.0004
  scene.add(ambient, sun)
  const ring = new T.LineLoop(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#f4b43a' }))
  const highlight = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      color: '#f4b43a',
      transparent: true,
      opacity: 0.19,
      depthWrite: false,
    }),
  )
  highlight.rotation.x = -Math.PI / 2
  scene.add(highlight, ring)
  const plane = new T.Plane(new T.Vector3(0, 1, 0), 0),
    ray = new T.Raycaster()
  const pins = names.map((id) => ({
    el: host.querySelector<HTMLElement>('[data-pin="' + id + '"]')!,
    pos: new T.Vector3(centers[id][0], 1.15, centers[id][1]),
  }))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  // Lead visitors from the entrance along the hall and through the selected arch.
  const trail = new T.InstancedMesh(new T.SphereGeometry(0.095, 10, 6), new T.MeshBasicMaterial(), 34)
  trail.frustumCulled = false
  scene.add(trail)
  let routeStart = performance.now()
  function route() {
    const [cx, cz] = centers[focus]
    const distance = 5.1 - cz,
      reach = cx === 0 ? 0 : 3.53
    const t = reduced.matches ? 1 : Math.min(1, (performance.now() - routeStart) / 1150)
    const steps = Math.ceil((distance + reach) / 0.36)
    trail.count = Math.ceil(t * steps)
    for (let i = 0; i < trail.count; i++) {
      const pos = (i * (distance + reach)) / steps
      const mat = new T.Matrix4().makeScale(1, 0.55, 1)
      mat.setPosition(Math.sign(cx) * Math.max(0, pos - distance), 0.12, 5.1 - Math.min(distance, pos))
      trail.setMatrixAt(i, mat)
      trail.setColorAt(i, new T.Color(i === trail.count - 1 ? 0xffffff : 0xc84e05))
    }
    trail.instanceMatrix.needsUpdate = true
    if (trail.instanceColor) trail.instanceColor.needsUpdate = true
    if (t < 1) invalidate()
  }
  let angle = 0.38,
    tilt = 0.84,
    zoom = 1,
    focus = initial,
    active = initial,
    approach = reduced.matches ? 0 : 1,
    destination = initial,
    frame = 0
  let x = 0,
    z = 0,
    width = 1,
    height = 1,
    desiredAngle = angle,
    desiredTilt = tilt,
    desiredZoom = zoom
  const mix = (a: number, b: number) =>
    Math.abs(a - b) < 0.002 || reduced.matches ? b : a + (b - a) * 0.21
  function draw() {
    frame = 0
    angle = mix(angle, desiredAngle)
    tilt = mix(tilt, desiredTilt)
    zoom = mix(zoom, desiredZoom)
    const [cx, cz] = centers[focus]
    const pan = Math.min(0.76, Math.max(0, zoom - 1))
    x = mix(x, cx * pan)
    z = mix(z, cz * pan)
    // Move the orbit's pivot into the chosen room as the camera descends.
    const [tx, tz] = centers[destination]
    const pivotX = T.MathUtils.lerp(x, tx, approach)
    const pivotZ = T.MathUtils.lerp(z, tz, approach)
    // Start above the room, matching the panorama's downward look, then settle beside it.
    const pitch = T.MathUtils.lerp(tilt, 1.32, approach)
    const heading = angle + approach * 0.7
    const span = Math.max(19.8, (17.8 * width) / height) / T.MathUtils.lerp(zoom, 5, approach)
    const h = (span * height) / width
    Object.assign(camera, { left: -span / 2, right: span / 2, top: h / 2, bottom: -h / 2 })
    camera.updateProjectionMatrix()
    camera.position.set(
      pivotX + 32 * Math.cos(pitch) * Math.sin(heading),
      0.7 + 32 * Math.sin(pitch),
      pivotZ + 32 * Math.cos(pitch) * Math.cos(heading),
    )
    camera.lookAt(pivotX, 0.7, pivotZ)
    camera.updateMatrixWorld()
    const [ax, az] = centers[active],
      depth = active === 'hall' ? 9.98 : 4.8
    highlight.scale.set(4.96, depth, 1)
    highlight.position.set(ax, 0.059, az)
    ring.position.set(ax, 0.068, az)
    const p = ring.geometry.getAttribute('position')
    if (!p || Math.abs(Math.abs(p.getZ(0)) - depth / 2) > 0.001) {
      ring.geometry.dispose()
      ring.geometry = new T.BufferGeometry().setFromPoints(
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([u, v]) => new T.Vector3(u * 2.48, 0, (v * depth) / 2)),
      )
    }
    route()
    renderer.render(scene, camera)
    for (const { el, pos } of pins) {
      const pt = pos.clone().project(camera)
      el.style.left = (pt.x + 1) * 50 + '%'
      el.style.top = (1 - pt.y) * 50 + '%'
    }
    if (
      [angle - desiredAngle, tilt - desiredTilt, zoom - desiredZoom, x - cx * pan, z - cz * pan].some(
        (n) => Math.abs(n) > 0.001,
      )
    )
      invalidate()
  }
  function invalidate() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function resize() {
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.setSize(width, height)
    invalidate()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  function hit(e: PointerEvent) {
    const b = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2((2 * (e.clientX - b.left)) / width - 1, 1 - (2 * (e.clientY - b.top)) / height),
      camera,
    )
    const point = ray.ray.intersectPlane(plane, new T.Vector3())
    if (!point || Math.abs(point.x) > 7.95 || Math.abs(point.z) > 5.26) return
    return names.find(
      (id) =>
        Math.abs(centers[id][0] - point.x) < 2.65 &&
        (id === 'hall' || Math.sign(point.z) === Math.sign(centers[id][1])),
    )
  }
  let drag: { x: number; y: number; a: number; t: number } | undefined
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, a: angle, t: tilt }
  }
  canvas.onpointermove = (e) => {
    if (drag) {
      desiredAngle = drag.a + (drag.x - e.clientX) * 0.009
      desiredTilt = T.MathUtils.clamp(drag.t + (e.clientY - drag.y) * 0.006, 0.46, 1.45)
    } else {
      const over = hit(e)
      active = over || focus
      canvas.style.cursor = over ? 'pointer' : 'grab'
    }
    invalidate()
  }
  canvas.onpointerup = (e) => {
    if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) {
      const target = hit(e)
      if (target) select(target)
    }
    drag = undefined
  }
  canvas.onpointercancel = () => {
    drag = undefined
  }
  canvas.onpointerleave = () => {
    active = focus
    invalidate()
  }
  resize()
  cancelAnimationFrame(frame)
  draw()
  return {
    approachRoom(room: Room, amount: number) {
      destination = room
      approach = amount
      invalidate()
    },
    update(room: Room) {
      if (room !== focus) routeStart = performance.now()
      focus = active = room
      invalidate()
    },
    control(action: string) {
      if (action === 'reset') {
        desiredZoom = 1
        desiredAngle = 0.38
        desiredTilt = 0.84
      }
      if (action === 'rotate') desiredAngle += Math.PI / 4
      if (action === 'plus' || action === 'minus')
        desiredZoom = T.MathUtils.clamp(desiredZoom + (action === 'plus' ? 0.28 : -0.28), 0.85, 1.88)
      invalidate()
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Line) {
          o.geometry.dispose()
          o.material.dispose()
        }
        if (o instanceof T.InstancedMesh) o.dispose()
      })
      sun.shadow.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
