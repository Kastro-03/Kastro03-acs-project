import { useMemo, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { Dialog } from './Dialog';
import { Thumb } from './Thumb';
import type { StudioApi } from '../hooks/useStudio';
import type { SupportedSize } from '../types';
import { SUPPORTED_SIZES } from '../types';
import { TEMPLATES } from '../utils/templates';

interface NewProjectDialogProps {
  studio: StudioApi;
  onClose: () => void;
}

export function NewProjectDialog({ studio, onClose }: NewProjectDialogProps) {
  const previews = useMemo(
    () => TEMPLATES.map((t) => ({ id: t.id, name: t.name, size: t.size, pixels: t.make() })),
    [],
  );

  return (
    <Dialog
      title="New project"
      onClose={onClose}
      wide
      footer={
        <button
          className="btn btn-accent ml-auto gap-1.5"
          onClick={() => {
            studio.newProject('Untitled', 32, null);
            onClose();
          }}
        >
          <Check size={13} />
          Create blank project
        </button>
      }
    >
      <p className="mb-3 text-xs leading-relaxed text-zinc-400">
        Start from a starter artwork (32×32) or create a blank canvas — you can resize it to{' '}
        {SUPPORTED_SIZES.join(', ')}px at any time from the palette panel. Your current project stays saved, so you
        can always return to it.
      </p>
      <ul className="grid gap-2.5 sm:grid-cols-3">
        {previews.map((t) => (
          <li key={t.id}>
            <button
              className="group w-full rounded-xl border border-edge bg-base-deep/40 p-2.5 text-left transition-all hover:border-accent/50 hover:bg-accent/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              onClick={() => {
                studio.newProject(t.name, t.size as SupportedSize, t.id);
                onClose();
              }}
            >
              <span className="mb-2 flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-base-deep">
                <Thumb pixels={t.pixels} size={t.size} target={116} />
              </span>
              <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-200 group-hover:text-white">
                <Sparkles size={11} className="text-accent-bright" />
                {t.name}
              </span>
              <span className="mt-0.5 block text-[10px] text-zinc-500">{t.size}×{t.size}px starter</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-zinc-600">
        Up to 10 projects are kept in this browser. Older ones are removed after you create a new one beyond the limit.
      </p>
    </Dialog>
  );
}
