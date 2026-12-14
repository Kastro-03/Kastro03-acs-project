import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { Point } from '../types';
import type { StudioApi } from '../hooks/useStudio';

interface CursorEventDetail extends Point {
  inside: boolean;
}

/**
 * Small status strip: current tool, cursor pixel coordinates, canvas size and
 * zoom controls. Canvas position travels through a lightweight CustomEvent so
 * hovering never re-renders the rest of the app.
 */
export function StatusBar({ studio }: { studio: StudioApi }) {
  const { tool, zoom, setZoom, zoomIn, zoomOut } = studio;
  const ed = studio.editorRef.current;
  const [cursor, setCursor] = useState<CursorEventDetail | null>(null);

  useEffect(() => {
    const onCursor = (e: Event): void => {
      const detail = (e as CustomEvent<CursorEventDetail>).detail;
      setCursor(detail);
    };
    window.addEventListener('pixel-studio:cursor', onCursor);
    return () => window.removeEventListener('pixel-studio:cursor', onCursor);
  }, []);

  const toolLabels: Record<string, string> = {
    pencil: 'Pencil — left button paint, right button stroke color',
    eraser: 'Eraser',
    fill: 'Fill — click to flood a connected region',
    eyedropper: 'Eyedropper — click a pixel to sample its color',
    line: 'Line — drag to draw, release to commit',
    rect: 'Rectangle outline — drag to size, release to commit',
    circle: 'Circle outline — drag to size, release to commit',
    move: 'Move — drag to shift the entire drawing',
  };

  return (
    <footer className="flex h-8 shrink-0 items-center gap-3 border-t border-edge bg-panel px-3 text-[11px] text-zinc-500">
      <span className="font-medium text-zinc-400">{toolLabels[tool] ?? ''}</span>
      <span className="h-3 w-px bg-edge" aria-hidden />
      <span className="w-24 font-mono">
        {cursor && cursor.inside ? `x:${cursor.x} y:${cursor.y}` : '—'}
      </span>
      <span className="h-3 w-px bg-edge" aria-hidden />
      <span>{ed ? `${ed.size}×${ed.size}px` : ''}</span>

      <div className="flex-1" />

      <div className="flex items-center gap-0.5" role="group" aria-label="Zoom controls">
        <button className="icon-btn h-6 w-6" onClick={zoomOut} title="Zoom out (-)" aria-label="Zoom out">
          <Minus size={13} />
        </button>
        <button
          className="btn h-6 min-w-[52px] px-1.5 font-mono text-[11px]"
          onClick={() => setZoom('fit')}
          title="Fit to window (F)"
        >
          {zoom === 'fit' ? 'Fit' : `${Math.round(zoom)}×`}
        </button>
        <button className="icon-btn h-6 w-6" onClick={zoomIn} title="Zoom in (+)" aria-label="Zoom in">
          <Plus size={13} />
        </button>
      </div>
    </footer>
  );
}
