import * as T from 'three'
import type { Room } from './places'

export const centers: Record<Room, [number, number]> = {
  hall: [0, 0],
  hasad: [-5.25, -2.55],
  office: [5.25, -2.55],
  khabia: [-5.25, 2.55],
  ghars: [5.25, 2.55],
}
export const names = Object.keys(centers) as Room[]
// An illustrative cutaway. Looking from the entrance towards the screen,
// the four side rooms follow the measured order of the real doors.
export function buildHouse(scene: T.Scene) {
  const cube = new T.BoxGeometry(),
    round = new T.CylinderGeometry(0.5, 0.5, 1, 16),
    ball = new T.SphereGeometry(0.5, 12, 8)
  const material = new T.MeshStandardMaterial({ roughness: 0.88 })
  const bulbs = new T.MeshStandardMaterial({ color: 0xfff1cb, emissive: 0xffc067 })
  const parts = new Map<T.BufferGeometry, { matrix: T.Matrix4; color: string }[]>()
  const obj = new T.Object3D()
  function add(
    geo: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    rot = 0,
    tilt = 0,
  ) {
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.rotation.set(0, rot, tilt)
    obj.updateMatrix()
    if (!parts.has(geo)) parts.set(geo, [])
    parts.get(geo)!.push({ matrix: obj.matrix.clone(), color })
  }
  const box = (...args: Parameters<typeof add> extends [unknown, ...infer P] ? P : never) =>
    add(cube, ...args)
  const oak = '#af6438',
    dark = '#493129',
    green = '#565e14',
    clay = '#c84e05',
    gold = '#f4b43a',
    white = '#fff2d8',
    ink = '#252b30',
    wine = '#5d0b07'
  const tile = ['#e8cfa6', '#efdcb9', '#ebd4af', '#e7c999', '#f4d8b7']
  let seed = 89
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  // Foundation, beveled-looking stacked plinth and tiled floors
  box(0, -0.52, 0, 16.42, 0.32, 10.98, wine)
  box(0, -0.33, 0, 16.28, 0.08, 10.84, gold)
  box(0, -0.2, 0, 16.14, 0.24, 10.7, '#99745b')
  for (let x = 0; x < 30; x++)
    for (let z = 0; z < 20; z++) {
      const main = x >= 11 && x <= 18 && z > 0 && z < 19
      const edge = x === 10 || x === 19
      const color = edge ? ink : main ? ((x + z) % 2 ? '#5a5350' : white) : tile[Math.floor(rand() * 5)]
      box((x - 14.5) * 0.52, -0.05, (z - 9.5) * 0.52, 0.514, 0.1, 0.514, color)
    }
  for (const s of [-1, 1]) box(s * 2.05, 0.007, 0, 0.12, 0.02, 9.7, clay)
  function wall(x: number, z: number, len: number, levels: number, side = false) {
    for (let i = 0; i < levels; i++) {
      let u = 0
      while (u < len - 0.001) {
        const piece = Math.min(len - u, u === 0 && i % 2 ? 0.39 : 0.8 + rand() * 0.15)
        const t = u + piece / 2 - len / 2
        if (piece > 0.02)
          box(
            x + (side ? 0 : t),
            0.155 + i * 0.31,
            z + (side ? t : 0),
            piece - 0.014,
            0.302,
            0.29 + rand() * 0.025,
            tile[Math.floor(rand() * tile.length)],
            side ? Math.PI / 2 : 0,
          )
        u += piece
      }
    }
    box(x, levels * 0.31 + 0.04, z, len, 0.085, 0.35, white, side ? Math.PI / 2 : 0)
  }
  wall(0, -5.14, 15.95, 9)
  for (const side of [-1, 1]) wall(4.4 * side, 5.14, 7.14, 1)
  box(0, 0.03, 5.13, 1.64, 0.07, 0.49, oak)
  for (const s of [-1, 1]) {
    wall(7.84 * s, -3.1, 4, 7, true)
    wall(7.84 * s, 2, 6.2, 1, true)
    wall(5.2 * s, 0, 5.2, 3)
    wall(2.65 * s, 0, 3.36, 3, true)
    wall(2.65 * s, -4.38, 1.48, 5, true)
    wall(2.65 * s, 4.3, 1.6, 1, true)
  }
  const arch = new T.TorusGeometry(0.82, 0.108, 6, 28, Math.PI)
  function doorway(x: number, z: number, side: boolean) {
    const angle = side ? Math.PI / 2 : 0
    for (const s of [-1, 1]) {
      const dx = side ? 0 : 0.82 * s,
        dz = side ? 0.82 * s : 0
      box(x + dx, 0.76, z + dz, 0.22, 1.52, 0.35, '#cda87b', angle)
      box(x + dx, 1.47, z + dz, 0.3, 0.13, 0.4, white, angle)
    }
    add(arch, x, 1.54, z, 1, 1, 1.55, '#ffdfac', angle)
    box(x, 2.36, z, 0.2, 0.32, 0.38, white, angle)
  }
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) doorway(s * 2.65, t * 2.58, true)
    for (const x of [3.9, 6.55]) {
      const p = x * s
      doorway(p, -4.95, false)
      box(p, 0.94, -4.91, 1.39, 1.26, 0.08, '#8d9edd')
      add(round, p, 1.55, -4.91, 1.38, 0.07, 1.38, '#8d9edd', Math.PI / 2, Math.PI / 2)
      for (const dx of [-0.43, 0, 0.43]) box(p + dx, 0.94, -4.84, 0.045, 1.26, 0.05, white)
      box(p, 0.34, -4.85, 1.63, 0.13, 0.32, white)
      box(p, 1.54, -4.84, 1.49, 0.07, 0.08, white)
    }
  }
  // Pull-down projection screen and a row of speakers.
  box(0, 1.47, -4.92, 3.55, 2.13, 0.08, ink)
  box(0, 1.47, -4.86, 3.46, 2.04, 0.05, white)
  for (const s of [-1, 1]) {
    box(s * 2.1, 1.28, -4.24, 0.42, 0.69, 0.34, ink)
    box(s * 2.1, 0.5, -4.24, 0.075, 1, 0.09, ink)
  }
  function table(x: number, z: number, w: number, d: number) {
    box(x, 0.73, z, w, 0.12, d, oak)
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        box(x + a * (w / 2 - 0.12), 0.35, z + b * (d / 2 - 0.12), 0.09, 0.7, 0.09, dark)
  }
  function chair(x: number, z: number, s: number, c = green) {
    box(x, 0.42, z, 0.54, 0.11, 0.55, c)
    box(x, 0.75, z + s * 0.25, 0.54, 0.64, 0.08, c)
    for (const a of [-0.2, 0.2])
      for (const b of [-0.2, 0.2]) box(x + a, 0.2, z + b, 0.055, 0.4, 0.055, dark)
  }
  function plant(x: number, z: number, y = 0, k = 1) {
    add(round, x, y + 0.24 * k, z, 0.5 * k, 0.48 * k, 0.5 * k, clay)
    add(round, x, y + 0.45 * k, z, 0.56 * k, 0.1 * k, 0.56 * k, '#d37e4e')
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4
      add(
        ball,
        x + Math.cos(a) * 0.19 * k,
        y + (0.71 + rand() * 0.28) * k,
        z + Math.sin(a) * 0.19 * k,
        0.19 * k,
        0.75 * k,
        0.28 * k,
        j % 2 ? '#4f7a41' : green,
        -a,
        -0.25 - rand(),
      )
    }
  }
  function books(x: number, z: number, y: number) {
    for (let i = 0; i < 3; i++)
      box(x, y + 0.035 + i * 0.07, z, 0.47, 0.065, 0.33, [wine, gold, green][i], 0.13 * i)
  }
  for (const s of [-1, 1]) {
    // Woven runners, with borders
    box(s * 5.2, 0.016, -2.51, 3.86, 0.024, 2.58, s < 0 ? green : wine)
    for (const t of [-1, 1]) box(s * 5.2, 0.032, -2.51 + t * 1.12, 3.65, 0.018, 0.05, gold)
    for (const i of [-1, 1]) {
      table(s * 5.24 + i * 1.06, -3.55, 1.72, 0.88)
      chair(s * 5.24 + i * 1.06, -2.69, 1, ink)
      books(s * 5.24 + i * 1.06, -3.51, 0.8)
    }
    plant(7.26 * s, -4.31)
    plant(s * 2.08, 4.32)
  }
  box(-5.27, 0.72, -0.45, 3.09, 1.36, 0.56, oak)
  for (let i = 0; i < 19; i++)
    box(
      -6.68 + i * 0.154,
      1.61,
      -0.46,
      0.118,
      0.34 + rand() * 0.33,
      0.32,
      [wine, green, white, clay][i % 4],
    )
  table(5.36, -1.02, 2.24, 0.86)
  books(5.75, -1, 0.8)
  plant(4.6, -0.98, 0.8, 0.52)
  box(5.15, 1.02, -1.15, 0.68, 0.43, 0.045, ink)
  box(5.15, 0.82, -1, 0.68, 0.045, 0.39, ink)
  // Kitchen cabinetry, countertop, coffee cups and foosball
  box(-5.1, 0.49, 0.64, 4.7, 0.98, 0.84, white)
  box(-5.1, 1.01, 0.64, 4.76, 0.09, 0.9, oak)
  for (let i = 0; i < 6; i++) {
    box(-7 + i * 0.76, 0.48, 1.08, 0.72, 0.82, 0.04, '#eddcc0')
    box(-7 + i * 0.76, 0.74, 1.12, 0.22, 0.05, 0.05, dark)
  }
  plant(-6.96, 0.63, 1.05, 0.63)
  table(-5.19, 2.84, 2.42, 1.06)
  for (const s of [-1, 1])
    for (const i of [-1, 1]) {
      chair(-5.19 + s * 0.68, 2.84 + i * 0.94, i, ink)
      add(round, -5.19 + s * 0.69, 0.9, 2.84 + i * 0.29, 0.18, 0.2, 0.18, white)
    }
  plant(-5.19, 2.84, 0.79, 0.54)
  table(-7.15, 3.52, 0.83, 1.84)
  box(-7.15, 0.8, 3.52, 0.78, 0.08, 1.74, green)
  for (let i = 0; i < 6; i++) box(-7.15, 0.91, 2.86 + i * 0.26, 1.05, 0.04, 0.04, ink)
  // Collaborative work table, paint and clay
  table(5.18, 2.54, 3.36, 1.34)
  for (let j = -1; j <= 1; j++)
    for (const s of [-1, 1]) {
      chair(5.18 + j * 1.06, 2.54 + s * 1.01, s, j ? green : clay)
      box(5.18 + j * 1.06, 0.807, 2.54 + s * 0.32, 0.61, 0.018, 0.43, white, 0.1 * j)
      add(round, 5.18 + j * 1.06, 0.88, 2.54 + s * 0.29, 0.22, 0.15, 0.22, [clay, gold, green][j + 1])
    }
  plant(7.18, 1.09)
  plant(3.21, 4.17)
  // Sitting nook in the hall
  box(1.58, 0.03, 1.14, 1.3, 0.03, 2.25, wine)
  for (const s of [-1, 1]) chair(1.65, 1.14 + s * 0.75, s, oak)
  add(round, 1.62, 0.29, 1.14, 0.61, 0.54, 0.61, '#99442e')
  plant(1.6, 1.14, 0.56, 0.4)
  bulbs.emissiveIntensity = 0.6
  for (const [x, z] of [
    [-5.16, 2.84],
    [5.18, 2.54],
    [-5.25, -3.6],
    [5.25, -3.6],
    [-2.65, -2.58],
    [2.65, -2.58],
    [-2.65, 2.58],
    [2.65, 2.58],
  ]) {
    const y = Math.abs(x) < 3 ? 2.69 : 2.11
    const lamp = new T.Mesh(ball, bulbs)
    lamp.scale.set(0.31, 0.35, 0.31)
    lamp.position.set(x, y, z)
    scene.add(lamp)
    add(round, x, y + 0.2, z, 0.34, 0.09, 0.34, dark)
    if (y < 2.5) box(x, y + 0.53, z, 0.026, 0.64, 0.026, dark)
  }
  for (const [geo, items] of parts) {
    const mesh = new T.InstancedMesh(geo, material, items.length)
    items.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, new T.Color(color))
    })
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
}
