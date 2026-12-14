import type { Point } from '../types';

/**
 * Pure pixel-buffer algorithms. Buffers are RGBA `Uint8ClampedArray`s of
 * size*size*4 bytes, row-major, and are always mutated only by the caller's
 * explicit choice (preview compositing copies first).
 */

export function newPixels(size: number): Uint8ClampedArray {
  return new Uint8ClampedArray(size * size * 4);
}

export function setPixel(
  buf: Uint8ClampedArray,
  size: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a: number,
): boolean {
  if (x < 0 || y < 0 || x >= size || y >= size) return false;
  const i = (y * size + x) * 4;
  buf[i] = r;
  buf[i + 1] = g;
  buf[i + 2] = b;
  buf[i + 3] = a;
  return true;
}

export function pixelAt(buf: Uint8ClampedArray, size: number, x: number, y: number): [number, number, number, number] | null {
  if (x < 0 || y < 0 || x >= size || y >= size) return null;
  const i = (y * size + x) * 4;
  return [buf[i], buf[i + 1], buf[i + 2], buf[i + 3]];
}

export function pixelsEqual(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function anyOpaque(pixels: Uint8ClampedArray): boolean {
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] !== 0) return true;
  }
  return false;
}

/**
 * Expand a set of points with optional vertical (symH: mirror across the
 * vertical center axis) and horizontal (symV) symmetry, deduplicated.
 */
export function applySymmetry(pts: readonly Point[], size: number, symH: boolean, symV: boolean): Point[] {
  const seen = new Set<number>();
  const out: Point[] = [];
  const add = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const k = y * size + x;
    if (!seen.has(k)) {
      seen.add(k);
      out.push({ x, y });
    }
  };
  for (const p of pts) {
    add(p.x, p.y);
    if (symH) add(size - 1 - p.x, p.y);
    if (symV) add(p.x, size - 1 - p.y);
    if (symH && symV) add(size - 1 - p.x, size - 1 - p.y);
  }
  return out;
}

export function paintPoints(
  buf: Uint8ClampedArray,
  size: number,
  pts: readonly Point[],
  rgba: readonly [number, number, number, number],
  symH: boolean,
  symV: boolean,
): void {
  for (const p of applySymmetry(pts, size, symH, symV)) {
    setPixel(buf, size, p.x, p.y, rgba[0], rgba[1], rgba[2], rgba[3]);
  }
}

/** Classic Bresenham integer line. Always continuous between the endpoints. */
export function bresenham(x0: number, y0: number, x1: number, y1: number): Point[] {
  const pts: Point[] = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = Math.round(x0);
  let y = Math.round(y0);
  for (;;) {
    pts.push({ x, y });
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
  return pts;
}

/** Rectangle outline; degenerates cleanly into a line when width or height is 0. */
export function rectOutlinePoints(x0: number, y0: number, x1: number, y1: number): Point[] {
  const xa = Math.min(x0, x1);
  const xb = Math.max(x0, x1);
  const ya = Math.min(y0, y1);
  const yb = Math.max(y0, y1);
  const pts: Point[] = [];
  for (let x = xa; x <= xb; x++) {
    pts.push({ x, y: ya }, { x, y: yb });
  }
  for (let y = ya + 1; y < yb; y++) {
    pts.push({ x: xa, y }, { x: xb, y });
  }
  return pts;
}

/**
 * Circle/ellipse outline from a bounding box. Parametric sampling with
 * mid-steps keeps the outline continuous at every size, including the
 * degenerate (line / point) cases.
 */
export function ellipseOutlinePoints(x0: number, y0: number, x1: number, y1: number): Point[] {
  const cx = (Math.round(x0) + Math.round(x1)) / 2;
  const cy = (Math.round(y0) + Math.round(y1)) / 2;
  const rx = Math.abs(Math.round(x1) - Math.round(x0)) / 2;
  const ry = Math.abs(Math.round(y1) - Math.round(y0)) / 2;

  const seen = new Set<number>();
  const pts: Point[] = [];
  const add = (x: number, y: number): void => {
    const k = y * 1024 + x;
    if (!seen.has(k)) {
      seen.add(k);
      pts.push({ x, y });
    }
  };

  if (rx === 0 && ry === 0) {
    add(Math.round(cx), Math.round(cy));
    return pts;
  }
  if (rx === 0) {
    for (let y = Math.round(cy - ry); y <= Math.round(cy + ry); y++) add(Math.round(cx), y);
    return pts;
  }
  if (ry === 0) {
    for (let x = Math.round(cx - rx); x <= Math.round(cx + rx); x++) add(x, Math.round(cy));
    return pts;
  }

  const n = Math.max(32, Math.ceil(2 * Math.PI * Math.max(rx, ry)));
  for (let i = 0; i < n; i++) {
    const t0 = (i * 2 * Math.PI) / n;
    const t1 = ((i + 0.5) * 2 * Math.PI) / n;
    add(Math.round(cx + rx * Math.cos(t0)), Math.round(cy + ry * Math.sin(t0)));
    add(Math.round(cx + rx * Math.cos(t1)), Math.round(cy + ry * Math.sin(t1)));
  }
  return pts;
}

/**
 * Iterative (stack-based) 4-connected flood fill with strict RGBA matching.
 * Returns true when at least one pixel changed.
 */
export function floodFill(
  buf: Uint8ClampedArray,
  size: number,
  startX: number,
  startY: number,
  fill: readonly [number, number, number, number],
): boolean {
  if (startX < 0 || startY < 0 || startX >= size || startY >= size) return false;
  const si = (startY * size + startX) * 4;
  const tr = buf[si];
  const tg = buf[si + 1];
  const tb = buf[si + 2];
  const ta = buf[si + 3];
  if (tr === fill[0] && tg === fill[1] && tb === fill[2] && ta === fill[3]) return false;

  const stack: number[] = [startY * size + startX];
  while (stack.length > 0) {
    const idx = stack.pop()!;
    const i = idx * 4;
    if (buf[i] !== tr || buf[i + 1] !== tg || buf[i + 2] !== tb || buf[i + 3] !== ta) continue;
    buf[i] = fill[0];
    buf[i + 1] = fill[1];
    buf[i + 2] = fill[2];
    buf[i + 3] = fill[3];
    const x = idx % size;
    if (x > 0) stack.push(idx - 1);
    if (x < size - 1) stack.push(idx + 1);
    if (idx >= size) stack.push(idx - size);
    if (idx < size * (size - 1)) stack.push(idx + size);
  }
  return true;
}

/** Translate every opaque pixel by (dx, dy); out-of-bounds pixels are clipped. */
export function movePixels(src: Uint8ClampedArray, size: number, dx: number, dy: number): Uint8ClampedArray {
  const out = newPixels(size);
  if (dx === 0 && dy === 0) {
    out.set(src);
    return out;
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      if (src[i + 3] === 0) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const j = (ny * size + nx) * 4;
      out[j] = src[i];
      out[j + 1] = src[i + 1];
      out[j + 2] = src[i + 2];
      out[j + 3] = src[i + 3];
    }
  }
  return out;
}

/**
 * Resample `src` (srcSize x srcSize) to dstSize x dstSize with
 * nearest-neighbor sampling. Growing upscales every pixel into a block;
 * shrinking maps each destination pixel to the source pixel in its region.
 * Supported sizes are integer multiples of each other, so pixels always
 * stay crisp.
 */
export function resizeCentered(src: Uint8ClampedArray, srcSize: number, dstSize: number): Uint8ClampedArray {
  const out = newPixels(dstSize);
  if (srcSize === dstSize) {
    out.set(src);
    return out;
  }
  for (let y = 0; y < dstSize; y++) {
    const sy = Math.min(srcSize - 1, Math.floor((y * srcSize) / dstSize));
    for (let x = 0; x < dstSize; x++) {
      const sx = Math.min(srcSize - 1, Math.floor((x * srcSize) / dstSize));
      const si = (sy * srcSize + sx) * 4;
      const di = (y * dstSize + x) * 4;
      out[di] = src[si];
      out[di + 1] = src[si + 1];
      out[di + 2] = src[si + 2];
      out[di + 3] = src[si + 3];
    }
  }
  return out;
}
