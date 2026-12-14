import { useMemo, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { Dialog } from './Dialog';
import { Thumb } from './Thumb';
import { exportPng, downloadBlob } from '../utils/png';
import type { StudioApi } from '../hooks/useStudio';

const SCALES = [1, 2, 4, 8, 16] as const;

export function ExportDialog({ studio, onClose }: { studio: StudioApi; onClose: () => void }) {
  const ed = studio.editorRef.current;
  const [name, setName] = useState(studio.current?.name ?? 'Untitled');
  const [scale, setScale] = useState<number>(1);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const dims = useMemo(() => (ed ? `${ed.size * scale}×${ed.size * scale}` : '—'), [ed, scale]);

  const doExport = async (): Promise<void> => {
    if (!ed || busy) return;
    setBusy(true);
    try {
      const blob = await exportPng(ed.pixels, ed.size, scale);
      downloadBlob(blob, name, scale);
      setDone(true);
      window.setTimeout(() => setDone(false), 1500);
    } catch (err) {
      window.alert(`Export failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title="Export PNG"
      onClose={onClose}
      footer={
        <button className="btn btn-accent ml-auto gap-1.5" onClick={() => void doExport()} disabled={busy}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
          {busy ? 'Exporting…' : 'Download PNG'}
        </button>
      }
    >
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex flex-col items-center gap-2">
          <div className="flex h-32 w-32 items-center justify-center rounded-lg border border-edge bg-base-deep">
            {ed ? <Thumb pixels={ed.pixels} size={ed.size} target={112} /> : <span className="text-xs text-zinc-600">No canvas</span>}
          </div>
          <p className="font-mono text-[11px] text-zinc-500">{dims}</p>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <label className="flex flex-col gap-1 text-xs text-zinc-400">
            File name
            <input
              className="field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Untitled"
              aria-label="Export file name"
            />
          </label>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-zinc-400">Scale (nearest-neighbor)</span>
            <div className="flex gap-1.5" role="radiogroup" aria-label="Export scale">
              {SCALES.map((s) => (
                <button
                  key={s}
                  role="radio"
                  aria-checked={scale === s}
                  className={`btn px-2.5 ${scale === s ? 'border-accent bg-accent/15 text-accent-bright' : ''}`}
                  onClick={() => setScale(s)}
                >
                  {s}×
                </button>
              ))}
            </div>
            <p className="text-[11px] text-zinc-600">
              {scale > 1 ? <span className="font-mono">@{scale}x</span> : 'name'}
              .png · pixels stay crisp at every scale
            </p>
          </div>
          {done ? <p className="text-[11px] text-emerald-400">Download started ✓</p> : null}
        </div>
      </div>
    </Dialog>
  );
}
