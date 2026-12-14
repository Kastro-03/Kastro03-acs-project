import type { EditorColor } from '../types';

/** Built-in preset palettes (3+ required; 5 shipped). */
export interface PresetPalette {
  id: string;
  name: string;
  colors: EditorColor[];
  opaque: boolean;
}

const c = (hex: string, a = 1): EditorColor => ({ hex, a });

export const PRESET_PALETTES: PresetPalette[] = [
  {
    id: 'sunset',
    name: 'Sunset',
    opaque: true,
    colors: [
      c('#241333'), c('#5b2a56'), c('#a83a58'), c('#e0562f'),
      c('#ff9e4a'), c('#ffd75e'), c('#fff3c4'),
    ],
  },
  {
    id: 'ocean',
    name: 'Ocean',
    opaque: true,
    colors: [
      c('#0b1d3a'), c('#153a6b'), c('#1f5f8b'), c('#2f8fb5'),
      c('#7fd1d8'), c('#d7f0f2'), c('#ffffff'),
    ],
  },
  {
    id: 'grassland',
    name: 'Grassland',
    opaque: true,
    colors: [
      c('#f2d16b'), c('#c8b24c'), c('#8fae3e'), c('#5d8a3b'),
      c('#3d6b34'), c('#274d27'), c('#1b301b'),
    ],
  },
  {
    id: 'midnight',
    name: 'Midnight',
    opaque: true,
    colors: [
      c('#0a0f1e'), c('#1c2340'), c('#3a4470'), c('#6a74a8'),
      c('#a8afcc'), c('#e6e9f5'),
    ],
  },
  {
    id: 'mono',
    name: 'Mono',
    opaque: true,
    colors: [c('#111111'), c('#3c3c3c'), c('#787878'), c('#bdbdbd'), c('#ffffff')],
  },
];
