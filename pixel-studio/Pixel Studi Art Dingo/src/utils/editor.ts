import type { EditorColor } from '../types';
import { hexToRgb } from './color';
import * as P from './pixels';
import { History } from './history';
import type { Snapshot } from '../types';
import { drawChecker, blitArtwork } from './render';

/**
 * Editor: the single source of truth for artwork + undo history.
 *
 * All destructive operations follow the same protocol:
 *   begin() -> mutate (with live preview) -> commit()
 * so exactly one history entry exists per gesture, no-ops create no
 * history entries, and cancel() restores the pre-gesture state.
 */
export class Editor {
  size: number;
  pixels: Uint8ClampedArray;

  private history = new History();
  private pendingBefore: Uint8ClampedArray | null = null;
  private pendingDirty = false;
  private onDirty: () => void;

  constructor(size: number, pixels?: Uint8ClampedArray, onDirty?: () => void) {
    this.size = size;
    this.pixels = pixels ? pixels.slice() : P.newPixels(size);
    this.onDirty = onDirty ?? ((): void => {});
  }

  get canUndo(): boolean {
    return this.history.canUndo;
  }
  get canRedo(): boolean {
    return this.history.canRedo;
  }

  /* ------------------------------ gestures ------------------------------ */

  /** Snapshot state before mutation; caller follows up with commit/cancel. */
  begin(): void {
    this.pendingBefore = this.pixels.slice();
    this.pendingDirty = false;
  }

  private mark(): void {
    this.pendingDirty = true;
  }

  /**
   * Commit the in-progress gesture. History is only extended when the pixel
   * buffer actually changed (no no-op history entries). Returns true when a
   * history entry was recorded.
   */
  commit(): boolean {
    if (this.pendingBefore === null) return false;
    if (this.pendingDirty) {
      this.history.push({ pixels: this.pendingBefore, size: this.size });
      this.onDirty();
      const changed = true;
      this.pendingBefore = null;
      this.pendingDirty = false;
      return changed;
    }
    this.pixels = this.pendingBefore;
    this.pendingBefore = null;
    this.pendingDirty = false;
    return false;
  }

  /** Abort the in-progress gesture, restoring the pre-gesture buffer. */
  cancel(): void {
    if (this.pendingBefore !== null) {
      this.pixels = this.pendingBefore;
      this.pendingBefore = null;
      this.pendingDirty = false;
    }
  }

  /* ------------------------------ tools ------------------------------ */

  /** Pencil / eraser step with Bresenham interpolation between samples. */
  paintBetween(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: EditorColor,
    erase: boolean,
    symH: boolean,
    symV: boolean,
  ): void {
    if (this.pendingBefore === null) this.begin();
    const rgba: [number, number, number, number] = erase
      ? [0, 0, 0, 0]
      : (() => {
          const [r, g, b] = hexToRgb(color.hex);
          return [r, g, b, Math.round(color.a * 255)];
        })();
    P.paintPoints(this.pixels, this.size, P.bresenham(x0, y0, x1, y1), rgba, symH, symV);
    this.mark();
  }

  /** Flood fill; returns true when any pixel changed. No history on no-ops. */
  fillAt(x: number, y: number, color: EditorColor): boolean {
    if (this.pendingBefore === null) this.begin();
    const [r, g, b] = hexToRgb(color.hex);
    const changed = P.floodFill(this.pixels, this.size, x, y, [r, g, b, Math.round(color.a * 255)]);
    if (changed) this.mark();
    return changed;
  }

  /** Shape preview (live, replaced on every move) over the pre-gesture buffer. */
  previewShape(
    kind: 'line' | 'rect' | 'circle',
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: EditorColor,
    symH: boolean,
    symV: boolean,
  ): void {
    if (this.pendingBefore === null) this.begin();
    const before = this.pendingBefore;
    if (before === null) throw new Error('gesture start failed');
    const preview = before.slice();
    const [r, g, b] = hexToRgb(color.hex);
    const rgba: [number, number, number, number] = [r, g, b, Math.round(color.a * 255)];
    let pts: ReadonlyArray<{ x: number; y: number }>;
    if (kind === 'line') pts = P.bresenham(x0, y0, x1, y1);
    else if (kind === 'rect') pts = P.rectOutlinePoints(x0, y0, x1, y1);
    else pts = P.ellipseOutlinePoints(x0, y0, x1, y1);
    P.paintPoints(preview, this.size, pts, rgba, symH, symV);
    this.pixels = preview;
    this.mark();
  }

  /** Move preview: translate every opaque pixel by (dx, dy), clipped. */
  previewMove(dx: number, dy: number): void {
    if (this.pendingBefore === null) this.begin();
    const before = this.pendingBefore;
    if (before === null) throw new Error('gesture start failed');
    const preview = P.movePixels(before, this.size, dx, dy);
    this.pixels = preview;
    if (!P.pixelsEqual(preview, before)) this.mark();
  }

  /* ------------------------------ history ------------------------------ */

  undo(): boolean {
    const cur: Snapshot = { pixels: this.pixels, size: this.size };
    const prev = this.history.undo(cur);
    if (!prev) return false;
    this.pixels = prev.pixels;
    this.size = prev.size;
    this.onDirty();
    return true;
  }

  redo(): boolean {
    const cur: Snapshot = { pixels: this.pixels, size: this.size };
    const next = this.history.redo(cur);
    if (!next) return false;
    this.pixels = next.pixels;
    this.size = next.size;
    this.onDirty();
    return true;
  }

  clearHistory(): void {
    this.history.clear();
  }

  /* ------------------------------ structure ------------------------------ */

  clearAll(): void {
    this.begin();
    this.pixels = P.newPixels(this.size);
    this.mark();
  }

  /** Resample artwork to `newSize` (nearest-neighbor, pixel-crisp). */
  resize(newSize: number): void {
    if (newSize === this.size) return;
    this.begin();
    this.pixels = P.resizeCentered(this.pixels, this.size, newSize);
    this.size = newSize;
    this.mark();
  }

  /* ------------------------------ misc ------------------------------ */

  sample(x: number, y: number): EditorColor | null {
    const c = P.pixelAt(this.pixels, this.size, x, y);
    if (!c) return null;
    const to = (v: number) => Math.round(v).toString(16).padStart(2, '0');
    return { hex: `#${to(c[0])}${to(c[1])}${to(c[2])}`, a: c[3] / 255 };
  }

  toSnapshot(): Snapshot {
    return { pixels: this.pixels.slice(), size: this.size };
  }

  static fromSnapshot(s: Snapshot, onDirty?: () => void): Editor {
    return new Editor(s.size, s.pixels, onDirty);
  }

  /** Draw artwork (checkerboard + optional grid / symmetry guides). */
  renderInto(
    ctx: CanvasRenderingContext2D,
    scale: number,
    opts: { grid?: boolean; symH?: boolean; symV?: boolean } = {},
  ): void {
    const w = this.size * scale;
    const h = this.size * scale;
    ctx.clearRect(0, 0, w, h);
    drawChecker(ctx, w, h, Math.max(1, Math.round(scale)));
    blitArtwork(ctx, this.pixels, this.size, scale);

    if (opts.grid && this.size < 128) {
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.16)';
      ctx.lineWidth = 1;
      for (let i = 1; i < this.size; i++) {
        const p = Math.round(i * scale) + 0.5;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(w, p);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (opts.symH || opts.symV) {
      ctx.save();
      ctx.strokeStyle = 'rgba(167,139,250,0.7)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.5;
      if (opts.symH) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + 0.5, 0);
        ctx.lineTo(w / 2 + 0.5, h);
        ctx.stroke();
      }
      if (opts.symV) {
        ctx.beginPath();
        ctx.moveTo(0, h / 2 + 0.5);
        ctx.lineTo(w, h / 2 + 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
