// Draws public/apple-touch-icon.png (180×180) from the same geometry as
// public/favicon.svg: blue gradient square, white "L" and a softer tick.
// Run with: node scripts/make-touch-icon.mjs
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const S = 180
const k = S / 64 // favicon viewBox is 64×64
const lerp = (a, b, t) => a + (b - a) * t
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const c0 = hexRgb('#4d9bff')
const c1 = hexRgb('#1b5fc4')

// round-capped strokes as polylines: [points, width, opacity]
const strokes = [
  [[[21, 15], [21, 47], [43, 47]], 7, 1],
  [[[31, 29], [36, 34], [46, 22]], 5, 0.75],
].map(([pts, w, a]) => [pts.map(([x, y]) => [x * k, y * k]), (w * k) / 2, a])

function distToSegment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax
  const dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

const raw = Buffer.alloc(S * (S * 4 + 1))
for (let y = 0; y < S; y++) {
  raw[y * (S * 4 + 1)] = 0 // filter: none
  for (let x = 0; x < S; x++) {
    const t = (x + y) / (2 * S) // diagonal gradient
    let rgb = c0.map((v, i) => lerp(v, c1[i], t))
    for (const [pts, r, a] of strokes) {
      let d = Infinity
      for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, distToSegment(x + 0.5, y + 0.5, pts[i], pts[i + 1]))
      const cover = Math.max(0, Math.min(1, r - d + 0.5)) * a // anti-aliased edge
      rgb = rgb.map((v) => lerp(v, 255, cover))
    }
    const o = y * (S * 4 + 1) + 1 + x * 4
    raw[o] = Math.round(rgb[0])
    raw[o + 1] = Math.round(rgb[1])
    raw[o + 2] = Math.round(rgb[2])
    raw[o + 3] = 255
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k2 = 0; k2 < 8; k2++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(S, 0)
ihdr.writeUInt32BE(S, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 6 // RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
])
writeFileSync(new URL('../public/apple-touch-icon.png', import.meta.url), png)
console.log(`apple-touch-icon.png written (${png.length} bytes)`)
