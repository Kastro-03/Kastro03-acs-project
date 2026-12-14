const KEY = 'pixel-studio:v1';

export interface StoredColor {
  hex: string;
  a: number;
}

export interface StoredProject {
  id: string;
  name: string;
  size: number;
  createdAt: number;
  updatedAt: number;
  /** RGBA bytes as a plain number array (JSON-friendly). */
  pixels: number[];
}

export interface StoreState {
  version: 1;
  projects: StoredProject[];
  lastProjectId: string | null;
  recentColors: StoredColor[];
  customPalette: StoredColor[];
}

const VALID_SIZES = [16, 32, 64, 128];

/** Hard cap on stored projects (storage safety, per spec). */
export const PROJECTS_LIMIT = 10;

/** Keep only the newest projects (by updatedAt), capped at PROJECTS_LIMIT. */
export function trimProjects(projects: StoredProject[]): StoredProject[] {
  if (projects.length <= PROJECTS_LIMIT) return projects;
  return [...projects].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, PROJECTS_LIMIT);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isStoredColor(c: unknown): c is StoredColor {
  if (typeof c !== 'object' || c === null) return false;
  const cc = c as Record<string, unknown>;
  return (
    typeof cc.hex === 'string' &&
    /^#[0-9a-f]{6}$/i.test(cc.hex) &&
    isFiniteNumber(cc.a) &&
    cc.a >= 0 &&
    cc.a <= 1
  );
}

function isStoredProject(p: unknown): p is StoredProject {
  if (typeof p !== 'object' || p === null) return false;
  const sp = p as Record<string, unknown>;
  if (
    typeof sp.id !== 'string' ||
    typeof sp.name !== 'string' ||
    !isFiniteNumber(sp.size) ||
    !VALID_SIZES.includes(sp.size) ||
    !isFiniteNumber(sp.createdAt) ||
    !isFiniteNumber(sp.updatedAt) ||
    !Array.isArray(sp.pixels)
  ) {
    return false;
  }
  if (sp.pixels.length !== sp.size * sp.size * 4) return false;
  // Spot-check a couple of entries instead of scanning 64k numbers.
  const px = sp.pixels as unknown[];
  if (px.length > 0 && (typeof px[0] !== 'number' || typeof px[px.length - 1] !== 'number')) return false;
  return true;
}

/** Load and validate persisted state. Returns null when missing/corrupt. */
export function loadStore(): StoreState | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const root = data as Record<string, unknown>;
  if (root.version !== 1 || !Array.isArray(root.projects)) return null;

  const projects = trimProjects((root.projects as unknown[]).filter(isStoredProject));
  const recentColors = (Array.isArray(root.recentColors) ? root.recentColors : []).filter(isStoredColor).slice(0, 24);
  const customPalette = (Array.isArray(root.customPalette) ? root.customPalette : []).filter(isStoredColor).slice(0, 48);

  let lastProjectId: string | null =
    typeof root.lastProjectId === 'string' && projects.some((p) => p.id === root.lastProjectId)
      ? root.lastProjectId
      : null;
  if (!lastProjectId && projects.length > 0) lastProjectId = projects[0].id;

  return { version: 1, projects, lastProjectId, recentColors, customPalette };
}

/** Persist state. Throws on quota / availability errors, which callers surface. */
export function saveStore(state: StoreState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function updateStore(mutate: (state: StoreState) => void): StoreState {
  const state = loadStore() ?? blankState();
  mutate(state);
  state.projects = trimProjects(state.projects);
  saveStore(state); // may throw
  return state;
}

export function blankState(): StoreState {
  return { version: 1, projects: [], lastProjectId: null, recentColors: [], customPalette: [] };
}
