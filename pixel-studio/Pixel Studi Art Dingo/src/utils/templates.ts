import * as P from './pixels';

/**
 * Deterministic starter artworks (first-launch example + New-dialog
 * templates). Each returns a fresh RGBA buffer.
 */

function hexB(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function blend(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  const tt = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * tt),
    Math.round(a[1] + (b[1] - a[1]) * tt),
    Math.round(a[2] + (b[2] - a[2]) * tt),
  ];
}

function px(buf: Uint8ClampedArray, size: number, x: number, y: number, color: string, a = 255): void {
  const [r, g, b] = hexB(color);
  P.setPixel(buf, size, x, y, r, g, b, a);
}

function pxRGBA(
  buf: Uint8ClampedArray,
  size: number,
  x: number,
  y: number,
  c: [number, number, number, number],
): void {
  P.setPixel(buf, size, x, y, c[0], c[1], c[2], c[3]);
}

function row(buf: Uint8ClampedArray, size: number, y: number, color: [number, number, number]): void {
  for (let x = 0; x < size; x++) P.setPixel(buf, size, x, y, color[0], color[1], color[2], 255);
}

function disc(
  buf: Uint8ClampedArray,
  size: number,
  cx: number,
  cy: number,
  r: number,
  color: [number, number, number],
): void {
  const rr = r * r;
  for (let y = Math.max(0, Math.ceil(cy - r)); y <= Math.min(size - 1, Math.floor(cy + r)); y++) {
    for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(size - 1, Math.floor(cx + r)); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= rr) P.setPixel(buf, size, x, y, color[0], color[1], color[2], 255);
    }
  }
}

export interface TemplateDef {
  id: string;
  name: string;
  size: number;
  make: () => Uint8ClampedArray;
}

/* ----------------------------- Mountain sunset ---------------------------- */

function mountainSunset(): Uint8ClampedArray {
  const s = 32;
  const buf = P.newPixels(s);

  // Sky: purple band at the top melting into a warm sunset.
  const top = hexB('#151038');
  const warm = hexB('#ff8e5a');
  for (let y = 0; y < 22; y++) {
    const t = y / 21;
    // Ease toward warm so the lower sky reads orange.
    const e = t < 0.6 ? t / 0.6 : 1;
    const c = blend(top, warm, e * e);
    row(buf, s, y, c);
  }
  for (let y = 22; y < 25; y++) row(buf, s, y, blend(warm, hexB('#ffb46b'), (y - 22) / 3));

  // Stars (upper sky)
  const stars: Array<[number, number]> = [
    [3, 3], [7, 8], [11, 2], [14, 6], [19, 4],
    [24, 2], [27, 7], [30, 4], [5, 12], [30, 12],
  ];
  for (const [x, y] of stars) px(buf, s, x, y, '#dbe4ff', 220);

  // Sun just above the ridge
  disc(buf, s, 21, 16, 4, [255, 199, 87]);
  disc(buf, s, 21, 16, 2, [255, 227, 153]);

  // Back mountain ridge (silhouette with a rim-light top row)
  const ridge = (x: number): number =>
    Math.round(6 + 7 * Math.pow(Math.abs(Math.sin(((x + 2) / 32) * Math.PI * 2.2)), 1.4));
  for (let x = 0; x < s; x++) {
    const topRow = 31 - ridge(x);
    for (let y = topRow; y < s; y++) {
      px(buf, s, x, y, y === topRow ? '#6d4390' : '#33204f');
    }
  }
  // Front ridge, shorter and darker, only where it rises above the back ridge
  const ridge2 = (x: number): number =>
    Math.round(3 + 5 * Math.pow(Math.abs(Math.sin(((x + 13) / 32) * Math.PI * 1.8)) + 0.4, 1.2));
  for (let x = 0; x < s; x++) {
    const topRow = 31 - ridge2(x);
    if (topRow >= 31 - ridge(x)) {
      for (let y = topRow; y < s; y++) {
        px(buf, s, x, y, y === topRow ? '#2b1840' : '#1d112c');
      }
    }
  }
  return buf;
}

/* ------------------------------- Small planet ----------------------------- */

function smallPlanet(): Uint8ClampedArray {
  const s = 32;
  const buf = P.newPixels(s);
  // Deep space
  for (let y = 0; y < s; y++) row(buf, s, y, [10, 12, 28]);
  // Stars
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const h = (x * 53 + y * 97 + 11) % 271;
      if (h < 8) px(buf, s, x, y, '#c9d6ff', h < 3 ? 255 : 150);
    }
  }
  // Planet with simple directional shading
  const cx = 15;
  const cy = 16;
  const r = 7;
  const light: [number, number, number] = [126, 164, 255];
  const dark: [number, number, number] = [34, 54, 124];
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > r * r) continue;
      const f = (dx + dy + 2 * r) / (4 * r); // small = top-left (lit), large = dark
      const c = blend(dark, light, 1 - f);
      if ((x === 12 && (y === 13 || y === 14)) || (x === 18 && (y === 17 || y === 18))) {
        pxRGBA(buf, s, x, y, [Math.round(c[0] * 0.7), Math.round(c[1] * 0.7), Math.round(c[2] * 0.75), 255]);
      } else {
        pxRGBA(buf, s, x, y, [c[0], c[1], c[2], 255]);
      }
    }
  }
  // Ring: front arc only (the part that dips below the planet)
  for (let i = 0; i <= 44; i++) {
    const t = Math.PI * (0.12 + 0.76 * (i / 44));
    const rx = Math.round(cx + 12 * Math.cos(t));
    const ry = Math.round(cy + 4.2 * Math.sin(t));
    const ddx = rx - cx;
    const ddy = ry - cy;
    if (ddx * ddx + ddy * ddy < 60) continue; // skip the part crossing the disc
    px(buf, s, rx, ry, '#e7bd5a');
  }
  return buf;
}

/* ------------------------------ Forest mushroom --------------------------- */

function forestMushroom(): Uint8ClampedArray {
  const s = 32;
  const buf = P.newPixels(s);
  // Night-forest backdrop gradient
  const top: [number, number, number] = [16, 30, 47];
  const bot: [number, number, number] = [36, 84, 59];
  for (let y = 0; y < s; y++) row(buf, s, y, blend(top, bot, y / (s - 1)));

  // Distant pines
  const pine = (x: number, topY: number, dark: boolean): void => {
    const leaf = dark ? '#16352a' : '#1d4534';
    for (let l = 0; l < 3; l++) {
      const y = topY + l * 4;
      const w = 2 + l;
      for (let i = -w; i <= w; i++) px(buf, s, x + i, y, leaf);
    }
    px(buf, s, x, topY + 12, '#3c2c20');
    px(buf, s, x, topY + 13, '#3c2c20');
  };
  pine(5, 8, true);
  pine(27, 10, false);

  // Grass
  for (let y = 27; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const h = (x * 13 + y * 7) % 11;
      px(buf, s, x, y, h === 0 ? '#4a8f5c' : h === 3 ? '#1f4a32' : '#2c6a44');
    }
  }

  // Mushroom stem
  for (let y = 18; y <= 29; y++) {
    for (let x = 13; x <= 18; x++) {
      px(buf, s, x, y, x === 18 ? '#c7b489' : '#e9dcbb');
    }
  }

  // Cap dome
  for (let y = 7; y <= 14; y++) {
    const t = (y - 15) / 8;
    const rr = 7 * Math.sqrt(Math.max(0, 1 - t * t));
    for (let x = Math.round(15 - rr); x <= Math.round(15 + rr); x++) px(buf, s, x, y, '#d94a3d');
  }
  // Cap rim (two darker rows)
  for (let x = 8; x <= 23; x++) px(buf, s, x, 15, '#c23b33');
  for (let x = 9; x <= 22; x++) px(buf, s, x, 16, '#a82e2a');

  // Spots
  const spots: Array<[number, number]> = [
    [11, 10], [12, 10], [16, 9], [17, 9],
    [19, 12], [13, 13], [16, 12],
  ];
  for (const [x, y] of spots) px(buf, s, x, y, '#f2e6c9');

  // Little companion mushroom
  for (let x = 24; x <= 26; x++) px(buf, s, x, 22, '#c95a2e');
  px(buf, s, 25, 22, '#f5ead0');
  for (let x = 23; x <= 27; x++) px(buf, s, x, 23, '#c95a2e');
  px(buf, s, 25, 23, '#a8461f');
  for (let y = 24; y <= 26; y++) px(buf, s, 25, y, y === 26 ? '#c9b589' : '#e5d6b3');
  return buf;
}

export const TEMPLATES: TemplateDef[] = [
  { id: 'mountain-sunset', name: 'Mountain Sunset', size: 32, make: mountainSunset },
  { id: 'small-planet', name: 'Small Planet', size: 32, make: smallPlanet },
  { id: 'forest-mushroom', name: 'Forest Mushroom', size: 32, make: forestMushroom },
];
