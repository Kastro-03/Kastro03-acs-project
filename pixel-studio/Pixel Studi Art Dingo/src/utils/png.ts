import { SUPPORTED_SIZES } from '../types';

/**
 * PNG export (nearest-neighbor, transparency preserved) and PNG import
 * (decode, fit to smallest supported square canvas, centered scaling).
 */

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return cleaned.length > 0 ? cleaned : 'pixel-art';
}

function renderToCanvas(pixels: Uint8ClampedArray, size: number, scale: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) throw new Error('Canvas 2D context unavailable');
  const data = new Uint8ClampedArray(pixels);
  octx.putImageData(new ImageData(data, size), 0, 0);

  const out = document.createElement('canvas');
  out.width = size * scale;
  out.height = size * scale;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, out.width, out.height);
  return out;
}

export function exportPng(
  pixels: Uint8ClampedArray,
  size: number,
  scale: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      const canvas = renderToCanvas(pixels, size, scale);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG encoding failed'));
      }, 'image/png');
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Export failed'));
    }
  });
}

/** Download a blob with the (sanitized) project name as the file name. */
export function downloadBlob(blob: Blob, name: string, scale: number): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = scale > 1 ? `${sanitizeFilename(name)}@${scale}x.png` : `${sanitizeFilename(name)}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ImportResult {
  pixels: Uint8ClampedArray;
  size: number;
  imageWidth: number;
  imageHeight: number;
}

/**
 * Decode a PNG file into the smallest supported square canvas that fits it.
 * Images larger than 128×128 are scaled down with nearest-neighbor sampling.
 */
export async function importPng(file: File): Promise<ImportResult> {
  const typeOk = file.type === 'image/png' || /\.png$/i.test(file.name);
  if (!typeOk) throw new Error('Please choose a PNG image.');

  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error('Could not decode the image.');

  try {
    const iw = bitmap.width;
    const ih = bitmap.height;
    if (iw < 1 || ih < 1) throw new Error('The image is empty.');
    if (iw > 8192 || ih > 8192) throw new Error('The image is too large.');

    const maxDim = Math.max(iw, ih);
    const target =
      (SUPPORTED_SIZES as readonly number[]).find((s) => s >= maxDim) ??
      (SUPPORTED_SIZES[SUPPORTED_SIZES.length - 1] as number);
    const f = maxDim > 128 ? 128 / maxDim : 1;
    const ow = Math.max(1, Math.round(iw * f));
    const oh = Math.max(1, Math.round(ih * f));

    const tmp = document.createElement('canvas');
    tmp.width = ow;
    tmp.height = oh;
    const ctx = tmp.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bitmap, 0, 0, ow, oh);
    const data = ctx.getImageData(0, 0, ow, oh).data;

    const out = new Uint8ClampedArray(target * target * 4);
    const ox = (target - ow) >> 1;
    const oy = (target - oh) >> 1;
    for (let y = 0; y < oh; y++) {
      for (let x = 0; x < ow; x++) {
        const si = (y * ow + x) * 4;
        const di = ((oy + y) * target + (ox + x)) * 4;
        out[di] = data[si];
        out[di + 1] = data[si + 1];
        out[di + 2] = data[si + 2];
        out[di + 3] = data[si + 3];
      }
    }
    return { pixels: out, size: target, imageWidth: iw, imageHeight: ih };
  } finally {
    bitmap.close();
  }
}
