import { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  FolderOpen,
  HelpCircle,
  Image as ImageIcon,
  Loader2,
  PencilRuler,
  Plus,
  Redo2,
  Save,
  Undo2,
} from 'lucide-react';
import type { StudioApi } from '../hooks/useStudio';
import { TOOLS } from '../types';

export interface StudioActions {
  onNew: () => void;
  onProjects: () => void;
  onExport: () => void;
  onHelp: () => void;
  onImport: (file: File) => Promise<void>;
}

const STATUS_TEXT: Record<StudioApi['saveState'], string> = {
  saved: 'Saved locally',
  saving: 'Saving…',
  error: 'Unsaved — click to retry',
};

export function TopBar({ studio, actions }: { studio: StudioApi; actions: StudioActions }) {
  const { current, saveState, canUndo, canRedo, undo, redo, saveNow, renameProject } = studio;
  const [name, setName] = useState(current?.name ?? '');
  const [focused, setFocused] = useState(false);

  // Keep the local name input in step with the current project — both when the
  // project switches (different id) and when the current project is renamed from
  // elsewhere (same id, new name, e.g. the Projects dialog). Never clobber what
  // the user is actively typing in the field.
  const lastKey = useRef<string | null>(null);
  if (current) {
    const key = current.id + '\u0000' + current.name;
    if (lastKey.current !== key) {
      lastKey.current = key;
      if (!focused) setName(current.name);
    }
  }

  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);

  const commitName = (): void => {
    if (!current) return;
    if (name.trim().length === 0) {
      setName(current.name);
      return;
    }
    if (name !== current.name) renameProject(current.id, name);
  };

  const toolHint = TOOLS.find((t) => t.id === studio.tool)?.description ?? '';

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      await actions.onImport(file);
    } catch (err) {
      window.alert(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setImporting(false);
    }
  };

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-edge bg-panel px-2.5">
      {/* Brand */}
      <div className="flex items-center gap-2 pr-1">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/20 text-accent-bright">
          <PencilRuler size={15} />
        </span>
        <span className="hidden text-sm font-semibold tracking-tight text-zinc-100 md:inline">
          Pixel Studio
        </span>
      </div>

      <span className="h-5 w-px bg-edge" aria-hidden />

      {/* Project name */}
      <div className="flex min-w-0 items-center gap-1.5">
        <input
          className="field hidden max-w-[220px] min-w-[90px] px-2 py-1 text-sm sm:block"
          value={name}
          placeholder="Untitled"
          onChange={(e) => setName(e.target.value)}
          onFocus={(e) => {
            setFocused(true);
            e.target.select();
          }}
          onBlur={() => {
            setFocused(false);
            commitName();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            if (e.key === 'Escape') {
              setName(current?.name ?? '');
              (e.target as HTMLInputElement).blur();
            }
          }}
          aria-label="Project name"
        />
        {/* Status */}
        {saveState === 'error' ? (
          <button
            className="flex items-center gap-1 rounded-md bg-rose-500/15 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-500/25"
            onClick={saveNow}
            title="Save now"
          >
            <Save size={12} />
            {STATUS_TEXT.error}
          </button>
        ) : (
          <span className="flex items-center gap-1 text-[11px] text-zinc-500">
            {saveState === 'saving' ? (
              <>
                <Loader2 size={12} className="animate-spin" /> Saving…
              </>
            ) : (
              <>
                <Check size={12} className="text-emerald-400" /> Saved
              </>
            )}
          </span>
        )}
      </div>

      <div className="flex-1" />

      {/* Undo / Redo */}
      <div className="flex items-center gap-0.5">
        <button className="icon-btn h-8 w-8" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)" aria-label="Undo">
          <Undo2 size={15} />
        </button>
        <button className="icon-btn h-8 w-8" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
          <Redo2 size={15} />
        </button>
      </div>

      <span className="h-5 w-px bg-edge" aria-hidden />

      {/* File actions */}
      <button className="btn gap-1.5" onClick={actions.onNew} title="New project">
        <Plus size={14} />
        <span className="hidden lg:inline">New</span>
      </button>
      <button className="btn gap-1.5" onClick={actions.onProjects} title="Projects…">
        <FolderOpen size={14} />
        <span className="hidden lg:inline">Projects</span>
      </button>

      <div className="relative">
        <button className="btn gap-1.5" onClick={() => fileRef.current?.click()} disabled={importing} title="Import PNG image">
          {importing ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />}
          <span className="hidden lg:inline">Import</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png"
          className="hidden"
          onChange={(e) => void handleImport(e)}
          aria-label="Import PNG file"
        />
      </div>

      <button className="btn btn-accent gap-1.5" onClick={actions.onExport} title="Export PNG…">
        <Download size={14} />
        <span className="hidden lg:inline">Export</span>
      </button>

      <button className="icon-btn h-8 w-8" onClick={actions.onHelp} title="Help & shortcuts" aria-label="Help">
        <HelpCircle size={16} />
      </button>
      <span className="hidden xl:inline text-[11px] text-zinc-600 max-w-[200px] truncate" title={toolHint}>
        {toolHint}
      </span>
    </header>
  );
}
