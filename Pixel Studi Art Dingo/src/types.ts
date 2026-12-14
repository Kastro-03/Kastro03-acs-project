/** Core shared types for Pixel Studio. */

export type ToolId =
  | 'pencil'
  | 'eraser'
  | 'fill'
  | 'eyedropper'
  | 'line'
  | 'rect'
  | 'circle'
  | 'move';

export interface ToolDef {
  id: ToolId;
  label: string;
  shortcut: string;
  description: string;
}

export const TOOLS: ToolDef[] = [
  { id: 'pencil', label: 'Pencil', shortcut: 'B', description: 'Draw pixels and freehand strokes' },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', description: 'Erase pixels to transparency' },
  { id: 'fill', label: 'Fill', shortcut: 'F', description: 'Fill a connected region' },
  { id: 'eyedropper', label: 'Eyedropper', shortcut: 'I', description: 'Sample a pixel’s color and alpha' },
  { id: 'line', label: 'Line', shortcut: 'L', description: 'Straight pixel-perfect line' },
  { id: 'rect', label: 'Rectangle', shortcut: 'R', description: 'Rectangular outline' },
  { id: 'circle', label: 'Circle', shortcut: 'C', description: 'Circle or ellipse outline' },
  { id: 'move', label: 'Move', shortcut: 'M', description: 'Move the whole artwork' },
];

export const SUPPORTED_SIZES = [16, 32, 64, 128] as const;
export type SupportedSize = (typeof SUPPORTED_SIZES)[number];

export interface Snapshot {
  pixels: Uint8ClampedArray;
  size: number;
}

export interface Point {
  x: number;
  y: number;
}

/** A user-selectable color: 6-digit hex + alpha in 0..1. */
export interface EditorColor {
  hex: string;
  a: number;
}

/** A project as shown in the projects list (decoded pixels included for thumbnails). */
export interface ProjectInfo {
  id: string;
  name: string;
  size: number;
  updatedAt: number;
  createdAt: number;
  pixels: Uint8ClampedArray;
}
