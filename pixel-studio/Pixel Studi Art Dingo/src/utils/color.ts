import type { EditorColor } from '../types';

const HEX_RE = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;

/** Normalize user input like "a12", "#A1b2c3" into "#a1b2c3". Returns null when invalid. */
export function parseHexInput(input: string): string | null {
  const m = input.trim().match(HEX_RE);
  if (!m || !m[1]) return null;
  let h = m[1];
  if (h.length === 3) {
    h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  }
  return '#' + h.toLowerCase();
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = parseHexInput(hex) ?? '#000000';
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const to = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

/** RGBA channels (a in 0..255) for a user color. */
export function rgbaFromColor(c: EditorColor): [number, number, number, number] {
  const [r, g, b] = hexToRgb(c.hex);
  return [r, g, b, Math.round(Math.max(0, Math.min(1, c.a)) * 255)];
}

/** Unique key for comparing colors (hex + rounded alpha). */
export function colorKey(c: EditorColor): string {
  return (parseHexInput(c.hex) ?? c.hex).toLowerCase() + '|' + Math.round(c.a * 255);
}

export function clampAlpha(a: number): number {
  return Math.max(0, Math.min(1, a));
}
