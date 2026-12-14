export type Pixels = (string | null)[]
export type Point = { x: number; y: number }
export type Size = 16 | 32 | 64 | 128
export type Project = { id: string; name: string; size: Size; pixels: Pixels }
export const sizes: Size[] = [16, 32, 64, 128]
export const blank = (size: number): Pixels => Array(size * size).fill(null)

export const palettes = {
  'Twilight': ['#10111b','#1d2030','#35354f','#625575','#9d7698','#d9a3ac','#f9d2bc','#fff1df','#592f62','#85519a','#ba7cbe','#b197fc','#e15d82','#ff8f86','#ffb47b','#f9d87a','#25334d','#354e68','#557d97','#78b2b5','#347363','#5fa17f','#a8cd8c','#deebab'],
  'Arcade': ['#14121c','#292347','#573a8e','#9765dc','#f7e8ff','#f967b0','#aa275b','#ea4b4b','#ff9e4f','#ffe069','#a9ef69','#45ce84','#207c72','#62dcf4','#3e83ed','#fff8e7'],
  'Forest': ['#152523','#254138','#395a48','#4a7651','#6d965a','#9fba72','#cbd58e','#f1edba','#3e3028','#654632','#90623c','#bb915d','#dac29c','#fff1d5','#7e9e9c','#b8cfcb'],
}

export function line(a: Point, b: Point, plot: (x: number, y: number) => void) {
  let { x, y } = a
  const dx = Math.abs(b.x - x), dy = -Math.abs(b.y - y)
  const sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1
  let error = dx + dy
  for (;;) {
    plot(x, y)
    if (x === b.x && y === b.y) return
    const step = 2 * error
    if (step >= dy) { error += dy; x += sx }
    if (step <= dx) { error += dx; y += sy }
  }
}

export function outline(a: Point, b: Point, ellipse: boolean, plot: (x: number, y: number) => void) {
  const left = Math.min(a.x, b.x), right = Math.max(a.x, b.x)
  const top = Math.min(a.y, b.y), bottom = Math.max(a.y, b.y)
  if (!ellipse || left === right || top === bottom) {
    if (ellipse) return line(a, b, plot)
    for (let x = left; x <= right; x++) { plot(x, top); plot(x, bottom) }
    for (let y = top; y <= bottom; y++) { plot(left, y); plot(right, y) }
    return
  }
  const rx = (right - left) / 2, ry = (bottom - top) / 2
  const cx = left + rx, cy = top + ry
  for (let x = left; x <= right; x++) {
    const y = ry * Math.sqrt(1 - ((x - cx) / rx) ** 2)
    plot(x, Math.round(cy - y)); plot(x, Math.round(cy + y))
  }
  for (let y = top; y <= bottom; y++) {
    const x = rx * Math.sqrt(1 - ((y - cy) / ry) ** 2)
    plot(Math.round(cx - x), y); plot(Math.round(cx + x), y)
  }
}

export function fill(pixels: Pixels, size: number, point: Point, color: string) {
  const start = point.y * size + point.x, original = pixels[start]
  if (original === color) return
  const queue = [start]
  pixels[start] = color
  for (let i = 0; i < queue.length; i++) {
    const index = queue[i], x = index % size
    const neighbors = [x > 0 ? index - 1 : -1, x < size - 1 ? index + 1 : -1, index - size, index + size]
    for (const next of neighbors) {
      if (pixels[next] !== original) continue
      pixels[next] = color
      queue.push(next)
    }
  }
}

export function shift(pixels: Pixels, size: number, dx: number, dy: number) {
  return pixels.map((_, index) => {
    const x = index % size - dx, y = Math.floor(index / size) - dy
    return x >= 0 && y >= 0 && x < size && y < size ? pixels[y * size + x] : null
  })
}

export function paint(canvas: HTMLCanvasElement, pixels: Pixels, size: number) {
  if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)
  pixels.forEach((color, i) => {
    if (!color) return
    ctx.fillStyle = color
    ctx.fillRect(i % size, Math.floor(i / size), 1, 1)
  })
}

export function project(name: string, size: Size, pixels = blank(size)): Project {
  return { id: crypto.randomUUID(), name, size, pixels }
}

const sky = ['#211a3b','#292044','#382750','#4a315d','#614069','#784d74','#915c80','#a76786','#bf788d','#d98b93','#e99d9a','#f2ad9c','#f7bfa1']
export function sunset(): Pixels {
  const pixels = blank(32)
  const set = (x: number, y: number, color: string) => { pixels[y * 32 + x] = color }
  const ridge = [21,21,20,19,18,17,16,15,13,12,11,10,11,12,13,14,15,16,17,18,18,17,16,15,14,13,14,15,16,17,18,20]
  const front = [23,24,25,25,26,27,27,28,28,29,29,29,30,30,31,31,31,31,30,30,29,28,27,27,26,25,24,24,23,23,22,22]
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    let c = sky[Math.min(12, Math.floor(y / 1.55))]
    if ((x - 19) ** 2 + (y - 13) ** 2 <= 36) c = y < 12 ? '#ffe5af' : y < 16 ? '#ffd095' : '#f9a782'
    if (y >= ridge[x]) c = x <= 11 || (x >= 22 && x <= 25) ? '#70557d' : '#453656'
    if (y === ridge[x] || (y === ridge[x] + 1 && x % 3 !== 0)) c = x > 6 && x < 15 ? '#d49aa3' : '#9b6e8a'
    if (y >= 23 + Math.floor((Math.sin(x * .32) + 1) * 2)) c = '#372b4c'
    if (y >= front[x]) c = '#252036'
    if (y >= 29 && (x < 8 || x > 24)) c = '#1b192c'
    set(x, y, c)
  }
  for (const [x,y] of [[3,3],[8,5],[14,2],[21,4],[27,2],[29,7],[5,9],[24,8],[11,3],[16,6],[1,6]]) set(x,y,'#d6a7b2')
  for (const [x, y] of [[2,20],[5,23],[28,22],[30,20],[1,24],[25,25]]) {
    for (let i = 0; i < 6 && y + i < 32; i++) {
      const radius = i < 2 ? 0 : i < 4 ? 1 : 2
      for (let j = -radius; j <= radius; j++) if (x+j >= 0 && x+j < 32) set(x+j,y+i,'#1b192c')
    }
  }
  return pixels
}

export function template(kind: string): Pixels {
  if (kind === 'Mountain Dusk') return sunset()
  const pixels = blank(32)
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const dx = x - 15.5, dy = y - 15.5
    if (kind === 'Tiny Planet') {
      const distance = dx * dx + dy * dy
      if (distance < 82) pixels[y * 32 + x] = dy < -4 ? '#ba9df4' : dy < 2 ? '#9271da' : '#614799'
      if (Math.abs(dy + dx * .35) < 1.1 && Math.abs(dx) < 14 && (distance > 82 || dy >= 0)) pixels[y * 32 + x] = '#ffd396'
      if ((x * 13 + y * 29) % 113 === 2 && distance > 120) pixels[y * 32 + x] = '#dfd0fc'
    } else {
      const cap = dx * dx + (dy + 1) ** 2 < 113 && dy < 0
      if (cap) pixels[y * 32 + x] = (x % 6 < 2 && y % 5 < 2) ? '#ffe6c0' : dy < -5 ? '#ef796d' : '#c94f65'
      if (Math.abs(dx) < 3.5 && dy >= 0 && dy < 9) pixels[y * 32 + x] = dx > 1 ? '#cfad91' : '#ffe6c0'
      if (dy >= 9 && dy < 11 && Math.abs(dx) < 10) pixels[y * 32 + x] = '#6eae83'
    }
  }
  return pixels
}
