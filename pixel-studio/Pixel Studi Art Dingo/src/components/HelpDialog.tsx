import { Dialog } from './Dialog';
import { TOOLS } from '../types';

const SHORTCUTS: Array<{ key: string; action: string }> = [
  { key: 'Ctrl + Z', action: 'Undo' },
  { key: 'Ctrl + Shift + Z / Ctrl + Y', action: 'Redo' },
  { key: 'Ctrl + S', action: 'Save project immediately' },
  { key: '+ / −', action: 'Zoom in / out' },
  { key: 'F', action: 'Fit canvas to window' },
  { key: 'G', action: 'Toggle grid' },
  { key: 'X', action: 'Swap primary/secondary color' },
  { key: 'Esc', action: 'Cancel in-progress stroke · close dialogs' },
];

const MOUSE: Array<{ key: string; action: string }> = [
  { key: 'Left button', action: 'Paint with the primary color' },
  { key: 'Right button', action: 'Paint with the secondary color' },
  { key: 'Drag', action: 'Freehand stroke · shape drag preview · move tool' },
  { key: 'Middle scroll / pinch', action: 'Zoom on touch devices' },
];

const TOOLS_HELP: Array<[string, string]> = [
  ['Pencil', 'Paint single pixels and freehand strokes.'],
  ['Eraser', 'Erase back to transparency.'],
  ['Fill', 'Flood a connected region with the active color.'],
  ['Eyedropper', 'Sample a pixel’s color and alpha into the active slot.'],
  ['Line', 'Drag a pixel-perfect straight line; release to commit.'],
  ['Rectangle', 'Drag to outline a rectangle.'],
  ['Circle', 'Drag to outline a circle or ellipse.'],
  ['Move', 'Drag to reposition the entire drawing (grid-aligned).'],
];

function KeyRow({ hotkey, action, listKey }: { hotkey: string; action: string; listKey: string }) {
  return (
    <li className="flex items-center justify-between gap-3 py-1" data-key={listKey}>
      <span className="text-xs text-zinc-300">{action}</span>
      <kbd className="rounded-md border border-edge bg-base-deep px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
        {hotkey}
      </kbd>
    </li>
  );
}

export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Help & shortcuts" onClose={onClose} wide>
      <div className="grid gap-5 sm:grid-cols-2">
        <section>
          <h4 className="section-title">Keyboard</h4>
          <ul className="divide-y divide-edge/60">
            {TOOLS.map((t) => (
              <KeyRow key={t.id} hotkey={t.shortcut} action={`${t.label} tool — ${t.description}`} listKey={t.id} />
            ))}
            {SHORTCUTS.map((s) => (
              <KeyRow key={s.key} hotkey={s.key} action={s.action} listKey={s.key} />
            ))}
          </ul>
        </section>
        <section>
          <h4 className="section-title">Mouse & touch</h4>
          <ul className="divide-y divide-edge/60">
            {MOUSE.map((m) => (
              <KeyRow key={m.key} hotkey={m.key} action={m.action} listKey={m.key} />
            ))}
          </ul>
          <h4 className="section-title mt-5">Tools</h4>
          <ul className="flex flex-col gap-1.5">
            {TOOLS_HELP.map(([n, d]) => (
              <li key={n} className="text-xs leading-relaxed text-zinc-400">
                <span className="font-medium text-zinc-200">{n}.</span> {d}
              </li>
            ))}
          </ul>
          <h4 className="section-title mt-5">About</h4>
          <p className="text-[11px] leading-relaxed text-zinc-500">
            Pixel Studio is a local-first pixel art editor. Everything — projects, palettes, preferences — is stored in
            this browser (localStorage <span className="font-mono">pixel-studio:v1</span>). No accounts, no network.
          </p>
        </section>
      </div>
    </Dialog>
  );
}
