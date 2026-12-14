/** Shared canvas rendering helpers (checkerboard, nearest-neighbor blit). */

/** Paint a two-tone checkerboard (transparency indicator) into `w`×`h`. */
export function drawChecker(ctx: CanvasRenderingContext2D, w: number, h: number, cell: number): void {
  const c = Math.max(1, Math.floor(cell));
  ctx.fillStyle = '#2a2932';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#232229';
  const cols = Math.ceil(w / c);
  const rows = Math.ceil(h / c);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if ((i + j) & 1) ctx.fillRect(i * c, j * c, c, c);
    }
  }
}

/** Blit an RGBA pixel buffer onto `ctx` at (0,0) scaled by `scale`, nearest-neighbor. */
export function blitArtwork(
  ctx: CanvasRenderingContext2D,
  pixels: Uint8ClampedArray,
  size: number,
  scale: number,
): void {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return;
  const data = new Uint8ClampedArray(pixels);
  octx.putImageData(new ImageData(data, size), 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, Math.round(size * scale), Math.round(size * scale));
  ctx.restore();
}
