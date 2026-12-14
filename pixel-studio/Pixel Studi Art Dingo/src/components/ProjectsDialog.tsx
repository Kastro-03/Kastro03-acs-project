import { useMemo, useState } from 'react';
import { PencilLine, Trash2 } from 'lucide-react';
import { Dialog } from './Dialog';
import { Thumb } from './Thumb';
import type { StudioApi } from '../hooks/useStudio';
import { formatRelativeTime } from '../utils/time';

export function ProjectsDialog({ studio, onClose }: { studio: StudioApi; onClose: () => void }) {
  const { projectsCache, refreshProjects, openProject, deleteProject, renameProject, current } = studio;

  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);

  const projects = useMemo(() => refreshProjects(), [projectsCache, refreshProjects]);

  const commitRename = (id: string): void => {
    const p = projects.find((x) => x.id === id);
    if (draft.trim().length > 0 && p && draft !== p.name) renameProject(id, draft);
    setRenaming(null);
  };

  return (
    <Dialog title="Projects" onClose={onClose} wide>
      {projects.length === 0 ? (
        <p className="py-8 text-center text-sm text-zinc-500">
          No projects yet — create one with <b>New project</b>.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {projects.map((p) => {
            const isCurrent = current?.id === p.id;
            const openIt = (): void => {
              if (!isCurrent) openProject(p.id);
              onClose();
            };
            return (
              <li
                key={p.id}
                className={`group cursor-pointer select-none rounded-lg border p-2.5 transition-colors ${
                  isCurrent
                    ? 'border-accent/50 bg-accent/5'
                    : 'border-edge bg-base-deep/40 hover:border-zinc-600 hover:bg-white/[0.03]'
                }`}
                role="button"
                tabIndex={0}
                aria-label={`Open project ${p.name}`}
                title="Click to open"
                onClick={(e) => {
                  // Let the card's own controls (rename input, rename/delete buttons) keep their clicks.
                  const t = e.target as HTMLElement | null;
                  if (t && (t.closest('button') || t.closest('input'))) return;
                  openIt();
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
                    e.preventDefault();
                    openIt();
                  }
                }}
              >
                <div className="flex aspect-square items-center justify-center overflow-hidden rounded-md bg-base-deep">
                  <Thumb pixels={p.pixels} size={p.size} target={128} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-1">
                  {renaming === p.id ? (
                    <input
                      className="field min-w-0 py-0.5 text-xs"
                      value={draft}
                      autoFocus
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => commitRename(p.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          (e.target as HTMLInputElement).blur();
                        }
                        if (e.key === 'Escape') setRenaming(null);
                      }}
                      aria-label="Rename project"
                    />
                  ) : (
                    <button
                      className="min-w-0 truncate text-left text-xs font-medium text-zinc-200 hover:text-white"
                      title="Click to open"
                      onClick={openIt}
                    >
                      {p.name}
                    </button>
                  )}
                  <span className="flex shrink-0 gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                    <button
                      className="icon-btn h-6 w-6"
                      title="Rename"
                      aria-label={`Rename ${p.name}`}
                      onClick={() => {
                        setRenaming(p.id);
                        setDraft(p.name);
                      }}
                    >
                      <PencilLine size={11} />
                    </button>
                    <button
                      className="icon-btn h-6 w-6 hover:bg-rose-500/20 hover:text-rose-300"
                      title="Delete"
                      aria-label={`Delete ${p.name}`}
                      onClick={() => setDeleting(p.id)}
                    >
                      <Trash2 size={11} />
                    </button>
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-zinc-600">
                  {p.size}×{p.size}px · {formatRelativeTime(p.updatedAt)}
              {isCurrent ? ' · open now' : ''}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {deleting ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200">
          <span>Delete “{projects.find((p) => p.id === deleting)?.name}”? This cannot be undone.</span>
          <span className="flex gap-1.5">
            <button className="btn h-7 px-2 text-xs" onClick={() => setDeleting(null)}>
              Cancel
            </button>
            <button
              className="btn h-7 border-rose-400/50 bg-rose-500/25 px-2.5 text-xs text-rose-100 hover:bg-rose-500/40"
              onClick={() => {
                deleteProject(deleting);
                setDeleting(null);
              }}
            >
              Delete project
            </button>
          </span>
        </div>
      ) : null}

      <p className="mt-4 text-[11px] leading-relaxed text-zinc-600">
        Click a project to open it in the editor. Projects live in this browser only — up to 10 most recent are kept.
      </p>
    </Dialog>
  );
}
