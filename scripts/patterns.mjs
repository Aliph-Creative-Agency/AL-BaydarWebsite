// Draws the faint page backgrounds: a Jerusalem stone wall and two cross-stitch
// (tatreez) patterns. All of them are original drawings made by this script.
import sharp from 'sharp'
import { writeFile } from 'node:fs/promises'
const out = 'public/media/'
let seed = 7
const random = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const between = (a, b) => a + (b - a) * random()

// Uneven courses of rough blocks. Blocks that cross the edge are drawn on both sides, so it tiles.
const W = 1600,
  H = 1200
const courses = [148, 122, 170, 138, 158, 118, 184, 162]
let y = 0,
  blocks = ''
for (const height of courses) {
  const widths = []
  let left = W
  while (left > 0) {
    const width = left < 330 ? left : between(130, 300)
    widths.push(width)
    left -= width
  }
  let x = between(0, 150)
  for (const width of widths) {
    const gap = 5,
      j = () => between(-5, 5)
    const x2 = x + width - gap,
      y1 = y + gap,
      y2 = y + height - gap,
      x1 = x + gap
    const shape = [
      [x1 + 7, y1 + j()],
      [(x1 + x2) / 2, y1 + j()],
      [x2 - 7, y1 + j()],
      [x2, y1 + 9],
      [x2 + j(), (y1 + y2) / 2],
      [x2, y2 - 9],
      [x2 - 9, y2 + j()],
      [(x1 + x2) / 2, y2 + j()],
      [x1 + 9, y2],
      [x1, y2 - 9],
      [x1 + j(), (y1 + y2) / 2],
      [x1, y1 + 9],
    ]
    const tone = `hsl(${between(30, 40)} ${between(18, 48)}% ${between(74, 90)}%)`
    for (const shift of [0, -W])
      blocks += `<polygon fill="${tone}" points="${shape.map(([a, b]) => (a + shift).toFixed(1) + ',' + b.toFixed(1)).join(' ')}"/>`
    x += width
  }
  y += height
}
const wall = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
<filter id="rough" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="4" seed="4" stitchTiles="stitch" result="n"/>
<feDisplacementMap in="SourceGraphic" in2="n" scale="17" xChannelSelector="R" yChannelSelector="G" result="d"/>
<feTurbulence type="fractalNoise" baseFrequency=".016 .024" numOctaves="6" seed="9" stitchTiles="stitch" result="g"/>
<feDiffuseLighting in="g" surfaceScale="9" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="52"/></feDiffuseLighting>
<feComposite in="d" in2="l" operator="arithmetic" k1="1.15" k2=".1" k3="0" k4="0"/></filter>
<g filter="url(#rough)"><rect width="${W}" height="${H}" fill="#77563c"/>${blocks}</g></svg>`
await sharp(Buffer.from(wall))
  .removeAlpha()
  .resize(1200)
  .webp({ quality: 50 })
  .toFile(out + 'pattern-stone.webp')

async function stitch(name, width, height, filled) {
  let path = ''
  for (let row = 0; row < height; row++)
    for (let col = 0; col < width; col++) if (filled(col, row)) path += `M${col} ${row}h.88v.88h-.88z`
  await writeFile(
    out + name + '.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="#5d0b07"><path d="${path}"/></svg>`,
  )
}
// One of the eight petals of the traditional star, mirrored into all the others.
const star = (x, y, size) => {
  const [far, near] = [Math.max(x, y), Math.min(x, y)]
  return near >= 1 && near <= size && far > near && far <= near + size
}
// Stars inside a lattice of stepped diamonds.
await stitch('pattern-stars', 48, 48, (col, row) => {
  const x = Math.abs(col - 24),
    y = Math.abs(row - 24),
    u = 24 - x,
    v = 24 - y,
    d = x + y
  if (star(x, y, 5) || x + y === 0) return true
  if (d === 24 || d === 21 || d === 27) return true
  if ((d === 18 || d === 30) && x % 3 !== 0) return true
  if ((d === 17 || d === 31) && x % 3 === 1) return true
  return star(u, v, 3) || u + v === 0
})
// Rows of slim cypress trees and amulet triangles between narrow borders.
const tiers = [0, 0, 1, 0, 1, 2, 1, 2, 3, 2, 3, 2, 3, 2, 3, 1, 0, 0, 2]
await stitch('pattern-cypress', 32, 60, (col, row) => {
  const x = Math.abs(col - 16),
    u = 16 - x
  const border = (r) =>
    r === 0 || r === 7
      ? true
      : r === 1 || r === 6
        ? col % 2 === 0
        : Math.abs((col % 8) - 4) >= 5 - r + 1 && r < 6
  if (row < 8) return border(row)
  if (row >= 30 && row < 38) return border(37 - row)
  if (row >= 10 && row < 29)
    return x <= tiers[row - 10] || (u + Math.abs(row - 19) <= 5 && (u + Math.abs(row - 19)) % 2 === 1)
  // Triangles pointing down hang between triangles pointing up.
  const down = 58 - row,
    up = row - 40
  if (down >= 0 && up >= 0) {
    if (x <= up / 2 && (x >= up / 2 - 1.5 || down < 2 || (up > 6 && up < 14 && x < up / 2 - 3)))
      return true
    if (u <= down / 2 && (u >= down / 2 - 1.5 || up < 2 || (down > 6 && down < 14 && u < down / 2 - 3)))
      return true
  }
  return false
})
