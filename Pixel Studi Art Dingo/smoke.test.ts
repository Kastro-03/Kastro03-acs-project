/* Headless smoke test for the non-DOM logic (Node, via esbuild bundle). */
import assert from 'node:assert/strict';
import * as P from './src/utils/pixels';
import { History } from './src/utils/history';
import { Editor } from './src/utils/editor';
import { TEMPLATES } from './src/utils/templates';
import { PRESET_PALETTES } from './src/utils/presets';
import { hexToRgb, rgbaFromColor, parseHexInput } from './src/utils/color';
import { formatRelativeTime } from './src/utils/time';

let pass = 0;
const ok = (name: string) => { pass++; console.log('  ✓', name); };

// pixels
{
  const px = P.newPixels(16);
  assert.equal(px.length, 16 * 16 * 4);
  P.setPixel(px, 16, 3, 4, 255, 0, 0, 255);
  assert.deepEqual(Array.from(P.pixelAt(px, 16, 3, 4)!), [255, 0, 0, 255]);
  ok('setPixel/pixelAt');

  const pts = P.bresenham(0, 0, 5, 2);
  assert.equal(pts.length, 6);
  ok('bresenham endpoints');

  // flood fill on 8x8: corner region of left half
  const f = P.newPixels(8);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) P.setPixel(f, 8, x, y, 10, 20, 30, 255);
  const before = P.anyOpaque(f);
  P.floodFill(f, 8, 0, 0, [255, 255, 0, 255]);
  assert.deepEqual(Array.from(P.pixelAt(f, 8, 3, 7)!), [255, 255, 0, 255]);
  assert.deepEqual(Array.from(P.pixelAt(f, 8, 4, 0)!), [0, 0, 0, 0]);
  assert.equal(before, true);
  ok('floodFill region isolation');

  // symmetry
  const s = P.newPixels(8);
  P.paintPoints(s, 8, [{ x: 1, y: 2 }], [1, 2, 3, 255], true, false);
  assert.deepEqual(Array.from(P.pixelAt(s, 8, 6, 2)!.slice(0, 3)), [1, 2, 3]);
  ok('horizontal symmetry mirror');

  // move
  const m = P.newPixels(8);
  P.setPixel(m, 8, 2, 2, 9, 9, 9, 255);
  const mm = P.movePixels(m, 8, 3, -1);
  assert.deepEqual(Array.from(P.pixelAt(mm, 8, 5, 1)!), [9, 9, 9, 255]);
  assert.deepEqual(Array.from(P.pixelAt(mm, 8, 2, 2)!), [0, 0, 0, 0]);
  ok('movePixels translate+clip');

  // resize: nearest-neighbor resample both directions (solid image must fill
  // the whole destination canvas, and the round-trip must preserve content)
  const r = P.newPixels(8);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) P.setPixel(r, 8, x, y, 1, 1, 1, 255);
  const big = P.resizeCentered(r, 8, 16);
  let full = true;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (P.pixelAt(big, 16, x, y)![3] !== 255) full = false;
  }
  assert.equal(full, true, 'grow 8->16 must upscale to fill 16x16');
  const small = P.resizeCentered(r, 8, 4);
  let smallFull = true;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    if (P.pixelAt(small, 4, x, y)![3] !== 255) smallFull = false;
  }
  assert.equal(smallFull, true, 'shrink 8->4 must downscale without cropping');
  const back = P.resizeCentered(big, 16, 8);
  assert.equal(P.anyOpaque(back), true);
  ok('resizeCentered upscale/downscale/round-trip');
}

// history
{
  const h = new History();
  const s2 = { pixels: P.newPixels(8), size: 8 };
  h.push(s2);
  assert.equal(h.canUndo, true);
  const undo = h.undo(s2);
  assert.ok(undo && h.canRedo);
  const redo = h.redo(undo!);
  assert.ok(redo);
  for (let i = 0; i < 120; i++) h.push({ pixels: P.newPixels(8), size: 8 });
  ok('history undo/redo + push churn');
}

// editor gesture protocol
{
  let dirtyCalls = 0;
  const ed = new Editor(32, P.newPixels(32), () => { dirtyCalls++; });
  ed.begin();
  ed.paintBetween(1, 1, 1, 1, { hex: 'ffffff', a: 1 }, false, false, false);
  const committed = ed.commit();
  assert.equal(committed, true);
  assert.equal(ed.canUndo, true);
  // no-op commit
  ed.begin();
  assert.equal(ed.commit(), false);
  assert.equal(ed.canUndo, true);
  // undo back
  assert.equal(ed.undo(), true);
  ok('editor begin/commit/undo no-op suppression');
}

// fill + sample
{
  const ed = new Editor(16, undefined, () => {});
  const okFill = ed.fillAt(0, 0, { hex: 'ff0000', a: 1 });
  assert.equal(okFill, true);
  assert.deepEqual(Array.from(ed.pixels.slice(0, 4)).map(Number), [255, 0, 0, 255]);
  const sampled = ed.sample(0, 0);
  assert.ok(sampled);
  if (sampled) assert.equal(sampled.hex.replace('#', ''), 'ff0000');
  ok('editor fill + sample');
}

// templates deterministic + opaque
{
  for (const t of TEMPLATES) {
    const a = t.make();
    const b = t.make();
    assert.equal(a.length, 32 * 32 * 4);
    assert.ok(P.pixelsEqual(a, b), `${t.id} deterministic`);
    assert.ok(P.anyOpaque(a), `${t.id} opaque`);
  }
  ok(`templates: ${TEMPLATES.length} deterministic`);
}

// presets & color utils
{
  assert.ok(PRESET_PALETTES.length >= 3);
  for (const pl of PRESET_PALETTES) {
    assert.ok(pl.colors.length >= 4);
    for (const c of pl.colors) rgbaFromColor(c);
  }
  const rgb = hexToRgb('0a142e');
  assert.deepEqual(Array.from(rgb), [10, 20, 46]);
  assert.equal(parseHexInput('  ABC '), '#aabbcc');
  assert.equal(parseHexInput('nope'), null);
  ok('presets + color utils');
}

// time
{
  const now = Date.now();
  assert.match(formatRelativeTime(now), /just now/);
  assert.match(formatRelativeTime(now - 5 * 60e3), /5m ago/);
  assert.match(formatRelativeTime(now - 3 * 3600e3), /3h ago/);
  assert.match(formatRelativeTime(now - 40 * 86400e3), /^\d{4}-\d{2}-\d{2}$/);
  ok('formatRelativeTime');
}

console.log(`\n${pass} groups passed ✅`);
