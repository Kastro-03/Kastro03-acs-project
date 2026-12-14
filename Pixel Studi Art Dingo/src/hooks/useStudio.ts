import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import type { EditorColor, ProjectInfo, SupportedSize, ToolId } from '../types';
import { Editor } from '../utils/editor';
import { colorKey } from '../utils/color';
import { importPng } from '../utils/png';
import { TEMPLATES } from '../utils/templates';
import { blankState, loadStore, updateStore, type StoredProject } from '../utils/storage';

export type SaveState = 'saved' | 'saving' | 'error';
export type ZoomLevel = 'fit' | number;

export interface CurrentProject {
  id: string;
  name: string;
  createdAt: number;
}

export interface StudioApi {
  editorRef: MutableRefObject<Editor>;
  version: number;
  canUndo: boolean;
  canRedo: boolean;

  // Project management
  current: CurrentProject | null;
  saveState: SaveState;
  projectsCache: ProjectInfo[] | null;
  refreshProjects: () => ProjectInfo[];
  openProject: (id: string) => void;
  newProject: (name: string, size: SupportedSize, templateId: string | null) => void;
  deleteProject: (id: string) => void;
  renameProject: (id: string, name: string) => void;

  // Edit operations
  undo: () => void;
  redo: () => void;
  clearCanvas: () => void;
  resizeCanvas: (size: number) => void;
  cancelOpenGesture: () => void;
  registerCancel: (fn: (() => void) | null) => void;
  fillTool: (x: number, y: number, color: EditorColor) => void;
  sampleAt: (x: number, y: number) => void;

  // Colors
  tool: ToolId;
  setTool: (t: ToolId) => void;
  primary: EditorColor;
  secondary: EditorColor;
  activeSlot: 'primary' | 'secondary';
  setActiveSlot: (s: 'primary' | 'secondary') => void;
  setPrimary: (c: EditorColor) => void;
  setSecondary: (c: EditorColor) => void;
  setColorActive: (c: EditorColor) => void;
  swapColors: () => void;
  recordRecent: (c: EditorColor) => void;
  recent: EditorColor[];
  palette: EditorColor[];
  addPaletteColor: (c: EditorColor) => void;
  removePaletteColor: (index: number) => void;

  // View
  zoom: ZoomLevel;
  setZoom: (z: ZoomLevel) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  /** CanvasStage reports the actually-resolved pixel scale for smart zoom steps. */
  noteResolvedScale: (n: number) => void;
  showGrid: boolean;
  setShowGrid: (v: boolean) => void;
  symH: boolean;
  setSymH: (v: boolean) => void;
  symV: boolean;
  setSymV: (v: boolean) => void;

  // Persistence
  saveNow: () => void;
  importFile: (file: File) => Promise<void>;
}

function uid(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  } catch {
    /* unsupported */
  }
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function baseNameFromFile(file: File): string {
  const base = file.name
    .replace(/\.png$/i, '')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return base.length > 0 ? base : 'Imported image';
}

export function useStudio(): StudioApi {
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);

  /* ------------------------------ save plumbing ------------------------------ */
  const pendingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const recentRef = useRef<EditorColor[]>([]);
  const paletteRef = useRef<EditorColor[]>([]);
  const currentRef = useRef<CurrentProject | null>(null);
  const gestureCancelRef = useRef<(() => void) | null>(null);
  const lastScaleRef = useRef(8);

  const editorRef = useRef<Editor | null>(null);
  if (editorRef.current === null) {
    editorRef.current = new Editor(32, undefined, () => scheduleSaveRef.current());
  }

  const doSave = useCallback(() => {
    const ed = editorRef.current!;
    const cur = currentRef.current;
    if (!cur) return;
    try {
      updateStore((s) => {
        const now = Date.now();
        const existing = s.projects.find((p) => p.id === cur.id);
        const entry: StoredProject = {
          id: cur.id,
          name: cur.name,
          size: ed.size,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
          pixels: Array.from(ed.pixels),
        };
        s.projects = [...s.projects.filter((p) => p.id !== cur.id), entry];
        s.lastProjectId = cur.id;
        s.recentColors = recentRef.current.slice(0, 12);
        s.customPalette = paletteRef.current.slice(0, 48);
      });
      pendingRef.current = false;
      setSaveState('saved');
    } catch (err) {
      console.error('Pixel Studio: save failed', err);
      setSaveState('error');
    }
  }, []);

  const scheduleSave = useCallback(() => {
    if (currentRef.current === null) return;
    pendingRef.current = true;
    setSaveState('saving');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      doSave();
    }, 350);
  }, [doSave]);

  const scheduleSaveRef = useRef(scheduleSave);
  useEffect(() => {
    scheduleSaveRef.current = scheduleSave;
  }, [scheduleSave]);

  const flushSave = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pendingRef.current) doSave();
  }, [doSave]);

  const saveNow = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    doSave();
  }, [doSave]);

  const onEditorDirty = useCallback(() => scheduleSaveRef.current(), []);

  /* ------------------------------ colors & view ------------------------------ */
  const [tool, setTool] = useState<ToolId>('pencil');
  const [primary, setPrimary] = useState<EditorColor>({ hex: '#f8fafc', a: 1 });
  const [secondary, setSecondary] = useState<EditorColor>({ hex: '#312e81', a: 1 });
  const [activeSlot, setActiveSlot] = useState<'primary' | 'secondary'>('primary');
  const [zoom, setZoom] = useState<ZoomLevel>('fit');
  const [showGrid, setShowGrid] = useState(false);
  const [symH, setSymH] = useState(false);
  const [symV, setSymV] = useState(false);
  const [recent, setRecent] = useState<EditorColor[]>([]);
  const [palette, setPalette] = useState<EditorColor[]>([]);
  const [current, setCurrentState] = useState<CurrentProject | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [projectsCache, setProjectsCache] = useState<ProjectInfo[] | null>(null);

  const setColorActive = useCallback(
    (c: EditorColor) => {
      if (activeSlot === 'primary') setPrimary(c);
      else setSecondary(c);
    },
    [activeSlot],
  );

  const swapColors = useCallback(() => {
    setPrimary(secondary);
    setSecondary(primary);
  }, [primary, secondary]);

  const recordRecent = useCallback((c: EditorColor) => {
    setRecent((prev) => {
      const key = colorKey(c);
      const next = [c, ...prev.filter((x) => colorKey(x) !== key)].slice(0, 12);
      recentRef.current = next;
      return next;
    });
  }, []);

  const persistPaletteQuiet = useCallback((nextColors: EditorColor[]) => {
    try {
      updateStore((s) => {
        s.customPalette = nextColors;
        s.recentColors = recentRef.current;
      });
    } catch {
      /* non-critical */
    }
  }, []);

  const addPaletteColor = useCallback(
    (c: EditorColor) => {
      setPalette((prev) => {
        const key = colorKey(c);
        const next = [...prev.filter((x) => colorKey(x) !== key), c].slice(-48);
        paletteRef.current = next;
        persistPaletteQuiet(next);
        return next;
      });
    },
    [persistPaletteQuiet],
  );

  const removePaletteColor = useCallback(
    (index: number) => {
      setPalette((prev) => {
        const next = prev.filter((_, i) => i !== index);
        paletteRef.current = next;
        persistPaletteQuiet(next);
        return next;
      });
    },
    [persistPaletteQuiet],
  );

  /* ------------------------------ project list ------------------------------ */

  const refreshProjects = useCallback((): ProjectInfo[] => {
    const s = loadStore() ?? blankState();
    const list = s.projects
      .filter((p) => p.pixels.length === p.size * p.size * 4)
      .map((p) => ({
        id: p.id,
        name: p.name,
        size: p.size,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        pixels: new Uint8ClampedArray(p.pixels),
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
    // Bail out with the same array reference when the content is unchanged:
    // callers may run this during render (useMemo), and a fresh reference
    // every call would spin an infinite re-render loop.
    setProjectsCache((prev) =>
      prev &&
      prev.length === list.length &&
      prev.every(
        (p, i) =>
          p.id === list[i].id &&
          p.name === list[i].name &&
          p.size === list[i].size &&
          p.updatedAt === list[i].updatedAt,
      )
        ? prev
        : list,
    );
    return list;
  }, []);

  /* ------------------------------ project actions ------------------------------ */

  const openProject = useCallback(
    (id: string) => {
      flushSave();
      const s = loadStore();
      const found = s?.projects.find((p) => p.id === id);
      if (!s || !found || found.pixels.length !== found.size * found.size * 4) return;
      const pixels = new Uint8ClampedArray(found.pixels);
      editorRef.current = new Editor(found.size, pixels, onEditorDirty);
      const cur = { id, name: found.name, createdAt: found.createdAt };
      currentRef.current = cur;
      setCurrentState(cur);
      setSaveState('saved');
      setZoom('fit');
      recentRef.current = s.recentColors;
      paletteRef.current = s.customPalette;
      setRecent(s.recentColors);
      setPalette(s.customPalette);
      bump();
      try {
        // Persist which project is open *immediately* (opening one is not a "dirty edit",
        // so it would otherwise wait for the first stroke before lastProjectId updates).
        updateStore((st) => {
          if (st.projects.some((p) => p.id === id)) st.lastProjectId = id;
        });
      } catch (err) {
        console.error('Pixel Studio: persisting current project failed', err);
      }
    },
    [bump, flushSave, onEditorDirty],
  );

  const newProject = useCallback(
    (name: string, size: SupportedSize, templateId: string | null) => {
      flushSave();
      const t = templateId ? TEMPLATES.find((x) => x.id === templateId) : undefined;
      const finalSize = t ? t.size : size;
      const pixels = t ? t.make() : undefined;
      const finalName = name.trim().length > 0 ? name.trim() : (t?.name ?? 'Untitled');
      const ed = new Editor(finalSize, pixels, onEditorDirty);
      const id = uid();
      editorRef.current = ed;
      const cur = { id, name: finalName, createdAt: Date.now() };
      currentRef.current = cur;
      setCurrentState(cur);
      bump();
      try {
        updateStore((s) => {
          const now = Date.now();
          const entry: StoredProject = {
            id,
            name: finalName,
            size: finalSize,
            createdAt: now,
            updatedAt: now,
            pixels: Array.from(ed.pixels),
          };
          s.projects = [...s.projects.filter((p) => p.id !== id), entry];
          s.lastProjectId = id;
        });
        setSaveState('saved');
      } catch (err) {
        console.error('Pixel Studio: new project save failed', err);
        setSaveState('error');
      }
    },
    [bump, flushSave, onEditorDirty],
  );

  const openImported = useCallback(
    (name: string, size: number, pixels: Uint8ClampedArray) => {
      const ed = new Editor(size, pixels, onEditorDirty);
      const id = uid();
      editorRef.current = ed;
      const cur = { id, name, createdAt: Date.now() };
      currentRef.current = cur;
      setCurrentState(cur);
      bump();
      try {
        updateStore((s) => {
          const now = Date.now();
          const entry: StoredProject = {
            id,
            name,
            size,
            createdAt: now,
            updatedAt: now,
            pixels: Array.from(pixels),
          };
          s.projects = [...s.projects.filter((p) => p.id !== id), entry];
          s.lastProjectId = id;
        });
        setSaveState('saved');
      } catch (err) {
        console.error('Pixel Studio: import save failed', err);
        setSaveState('error');
      }
    },
    [bump, onEditorDirty],
  );

  const importFile = useCallback(
    async (file: File) => {
      try {
        const res = await importPng(file);
        flushSave();
        openImported(baseNameFromFile(file), res.size, res.pixels);
      } catch (err) {
        throw err instanceof Error ? err : new Error('Import failed');
      }
    },
    [flushSave, openImported],
  );

  const deleteProject = useCallback(
    (id: string) => {
      const s = loadStore();
      if (!s || !s.projects.some((p) => p.id === id)) return;
      const wasCurrent = currentRef.current?.id === id;
      if (!wasCurrent) flushSave();
      try {
        const others = [...s.projects].filter((p) => p.id !== id).sort((a, b) => b.updatedAt - a.updatedAt);
        const nextId = wasCurrent ? (others[0]?.id ?? null) : null;
        // Drop pending work for the project being removed so a later flush
        // cannot resurrect it.
        pendingRef.current = false;
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        updateStore((st) => {
          st.projects = st.projects.filter((p) => p.id !== id);
          if (st.lastProjectId === id) st.lastProjectId = st.projects[0]?.id ?? null;
        });
        setSaveState('saved');
        if (wasCurrent) {
          if (nextId) {
            currentRef.current = null;
            openProject(nextId);
          } else {
            currentRef.current = null;
            newProject('Untitled', 32, null);
          }
        }
        window.dispatchEvent(new CustomEvent('pixel-studio:projects-changed'));
      } catch (err) {
        console.error('Pixel Studio: delete failed', err);
        setSaveState('error');
      }
    },
    [flushSave, newProject, openProject],
  );

  const renameProject = useCallback(
    (id: string, name: string) => {
      const clean = name.trim().length > 0 ? name.trim() : 'Untitled';
      try {
        updateStore((s) => {
          const p = s.projects.find((x) => x.id === id);
          if (p) {
            p.name = clean;
            p.updatedAt = Date.now();
          }
        });
      } catch (err) {
        console.error('Pixel Studio: rename failed', err);
      }
      if (currentRef.current?.id === id) {
        const cur = { ...currentRef.current, name: clean };
        currentRef.current = cur;
        setCurrentState(cur);
        scheduleSaveRef.current();
      }
      window.dispatchEvent(new CustomEvent('pixel-studio:projects-changed'));
    },
    [],
  );

  /* ------------------------------ edit actions ------------------------------ */

  const undo = useCallback(() => {
    const ed = editorRef.current!;
    if (ed.undo()) {
      bump();
      scheduleSave();
    }
  }, [bump, scheduleSave]);

  const redo = useCallback(() => {
    const ed = editorRef.current!;
    if (ed.redo()) {
      bump();
      scheduleSave();
    }
  }, [bump, scheduleSave]);

  const clearCanvas = useCallback(() => {
    const ed = editorRef.current!;
    ed.clearAll();
    ed.commit();
    bump();
  }, [bump]);

  const resizeCanvas = useCallback(
    (size: number) => {
      const ed = editorRef.current!;
      ed.resize(size);
      if (ed.commit()) scheduleSave();
      // Re-fit the view so the (likely much larger/smaller) canvas never
      // pushes the status bar's zoom controls off-screen.
      setZoom('fit');
      bump();
    },
    [bump, scheduleSave],
  );

  const cancelOpenGesture = useCallback(() => {
    gestureCancelRef.current?.();
  }, []);

  const fillTool = useCallback(
    (x: number, y: number, color: EditorColor) => {
      const ed = editorRef.current!;
      const changed = ed.fillAt(x, y, color);
      if (changed) recordRecent(color);
      ed.commit();
      bump();
    },
    [bump, recordRecent],
  );

  const sampleAt = useCallback(
    (x: number, y: number) => {
      const ed = editorRef.current!;
      const c = ed.sample(x, y);
      if (c) {
        setColorActive(c);
        recordRecent(c);
        bump();
      }
    },
    [bump, recordRecent, setColorActive],
  );

  /* ------------------------------ view helpers ------------------------------ */

  const zoomIn = useCallback(() => {
    setZoom((z) => {
      const base = typeof z === 'number' ? z : lastScaleRef.current;
      return Math.min(64, Math.max(2, Math.round(base * 1.5)));
    });
  }, []);
  const zoomOut = useCallback(() => {
    setZoom((z) => {
      const base = typeof z === 'number' ? z : lastScaleRef.current;
      return Math.max(1, Math.round(base / 1.5));
    });
  }, []);
  const noteResolvedScale = useCallback((n: number) => {
    lastScaleRef.current = n;
  }, []);

  /* ------------------------------ first launch ------------------------------ */

  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;

    const s = loadStore() ?? blankState();
    recentRef.current = s.recentColors;
    paletteRef.current = s.customPalette;
    setRecent(s.recentColors);
    setPalette(s.customPalette);

    if (s.projects.length > 0) {
      const id = s.lastProjectId ?? s.projects[0].id;
      openProject(id);
      refreshProjects();
    } else {
      // First launch: open the “Small Planet” example as an editable project.
      const t = TEMPLATES.find((x) => x.id === 'small-planet')!;
      const ed = new Editor(t.size, t.make(), onEditorDirty);
      const id = uid();
      editorRef.current = ed;
      const cur = { id, name: t.name, createdAt: Date.now() };
      currentRef.current = cur;
      setCurrentState(cur);
      bump();
      try {
        updateStore((st) => {
          const now = Date.now();
          st.projects = [
            { id, name: t.name, size: t.size, createdAt: now, updatedAt: now, pixels: Array.from(ed.pixels) },
          ];
          st.lastProjectId = id;
        });
        setSaveState('saved');
      } catch (err) {
        console.error('Pixel Studio: initial save failed', err);
        setSaveState('error');
      }
      setProjectsCache([
        { id, name: t.name, size: t.size, createdAt: cur.createdAt, updatedAt: cur.createdAt, pixels: ed.pixels.slice() },
      ]);
    }
  }, [bump, onEditorDirty, openProject, refreshProjects]);

  const onBeforeUnload = (): void => {
    if (pendingRef.current) {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      doSave();
    }
  };
  useEffect(() => {
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [doSave]);

  /* ------------------------------ register gesture cancel ------------------------------ */
  const registerCancel = useCallback((fn: (() => void) | null) => {
    gestureCancelRef.current = fn;
  }, []);

  /* ------------------------------ derived ------------------------------ */
  const ed = editorRef.current!;

  return {
    editorRef: editorRef as MutableRefObject<Editor>,
    version,
    canUndo: ed.canUndo,
    canRedo: ed.canRedo,

    current,
    saveState,
    projectsCache,
    refreshProjects,
    openProject,
    newProject,
    deleteProject,
    renameProject,

    undo,
    redo,
    clearCanvas,
    resizeCanvas,
    cancelOpenGesture,
    registerCancel,
    fillTool,
    sampleAt,

    tool,
    setTool,
    primary,
    secondary,
    activeSlot,
    setActiveSlot,
    setPrimary,
    setSecondary,
    setColorActive,
    swapColors,
    recordRecent,
    recent,
    palette,
    addPaletteColor,
    removePaletteColor,

    zoom,
    setZoom,
    zoomIn,
    zoomOut,
    noteResolvedScale,
    showGrid,
    setShowGrid,
    symH,
    setSymH,
    symV,
    setSymV,

    saveNow,
    importFile,
  };
}
