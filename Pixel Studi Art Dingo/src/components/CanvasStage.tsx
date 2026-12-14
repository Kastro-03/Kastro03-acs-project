import { useCallback, useEffect, useRef, useState } from 'react';
import type { EditorColor, Point } from '../types';
import type { StudioApi } from '../hooks/useStudio';

type GestureMode = 'none' | 'live' | 'shape' | 'move';
type ShapeKind = 'line' | 'rect' | 'circle';

interface GestureState {
  mode: GestureMode;
  kind: ShapeKind | null;
  start: Point;
  last: Point;
  color: EditorColor;
  erase: boolean;
  pointerId: number;
}

const IDLE: GestureState = {
  mode: 'none',
  kind: null,
  start: { x: 0, y: 0 },
  last: { x: 0, y: 0 },
  color: { hex: '#ffffff', a: 1 },
  erase: false,
  pointerId: -1,
};

export function CanvasStage({ studio }: { studio: StudioApi }) {
  const {
    editorRef, version, tool, primary, secondary,
    showGrid, symH, symV, zoom,
    fillTool, sampleAt, recordRecent, noteResolvedScale,
  } = studio;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gestureRef = useRef<GestureState>(IDLE);
  const rafRef = useRef(0);
  const scaleRef = useRef(1);
  const [hoverPx, setHoverPx] = useState<Point | null>(null);
  const [dragging, setDragging] = useState(false);

  // Publish cursor coordinates for the status bar (lightweight event channel).
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('pixel-studio:cursor', {
        detail: { x: hoverPx?.x ?? 0, y: hoverPx?.y ?? 0, inside: hoverPx !== null },
      }),
    );
  }, [hoverPx]);

  const optsRef = useRef({ zoom, showGrid, symH, symV, hoverPx, tool });
  optsRef.current = { zoom, showGrid, symH, symV, hoverPx, tool };

  const renderNow = useCallback(() => {
    const canvas = canvasRef.current;
    const ed = editorRef.current;
    if (!canvas || !ed) return;
    const size = ed.size;
    const { zoom: z, showGrid: g, symH: sh, symV: sv, hoverPx: hp, tool: tl } = optsRef.current;
    const cw = containerRef.current;
    const availW = cw ? Math.max(48, cw.clientWidth - 32) : 512;
    const availH = cw ? Math.max(48, cw.clientHeight - 32) : 512;
    let scale = z === 'fit'
      ? Math.floor(Math.min(availW / size, availH / size))
      : z;
    scale = Math.max(1, Math.min(64, Math.round(scale)));
    scaleRef.current = scale;
    noteResolvedScale(scale);
    const w = size * scale;
    const h = size * scale;

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ed.renderInto(ctx, scale, { grid: g, symH: sh, symV: sv });

    if (hp !== null) {
      const inBounds = hp.x >= 0 && hp.y >= 0 && hp.x < size && hp.y < size;
      if (inBounds) {
        ctx.save();
        ctx.fillStyle = tl === 'eraser' ? 'rgba(248,113,113,0.30)' : 'rgba(255,255,255,0.22)';
        ctx.fillRect(hp.x * scale, hp.y * scale, scale, scale);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1;
        ctx.strokeRect(hp.x * scale + 0.5, hp.y * scale + 0.5, scale - 1, scale - 1);
        ctx.restore();
      }
    }
  }, [editorRef, noteResolvedScale]);

  const requestRender = useCallback(() => {
    if (rafRef.current === 0) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        renderNow();
      });
    }
  }, [renderNow]);

  useEffect(() => {
    requestRender();
  }, [
    version, showGrid, symH, symV, zoom, tool, primary, secondary, requestRender,
  ]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => requestRender());
    ro.observe(el);
    return () => ro.disconnect();
  }, [requestRender]);

  const toPx = useCallback(
    (clientX: number, clientY: number): Point | null => {
      const canvas = canvasRef.current;
      const ed = editorRef.current;
      if (!canvas || !ed) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0) return null;
      const s = Math.max(1, scaleRef.current);
      return {
        x: Math.floor((clientX - rect.left) / s),
        y: Math.floor((clientY - rect.top) / s),
      };
    },
    [editorRef],
  );

  const inBounds = (p: Point): boolean => {
    const size = editorRef.current?.size ?? 0;
    return p.x >= 0 && p.y >= 0 && p.x < size && p.y < size;
  };

  const clampPoint = (p: Point): Point => {
    const size = editorRef.current?.size ?? 1;
    return {
      x: Math.max(0, Math.min(size - 1, p.x)),
      y: Math.max(0, Math.min(size - 1, p.y)),
    };
  };

  /* ------------------------------ gestures ------------------------------ */

  const startGesture = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>, color: EditorColor, erase: boolean) => {
      const ed = editorRef.current;
      const raw = toPx(e.clientX, e.clientY);
      if (!ed || !raw) return;
      const p = inBounds(raw) ? raw : clampPoint(raw);
      if (!inBounds(raw)) {
        // Started off-canvas: only allowed for shape tools (preview clamps).
        if (tool !== 'line' && tool !== 'rect' && tool !== 'circle') return;
      }

      if (tool === 'eyedropper') {
        if (inBounds(raw)) sampleAt(p.x, p.y);
        return;
      }

      const kind: ShapeKind | null =
        tool === 'line' ? 'line' : tool === 'rect' ? 'rect' : tool === 'circle' ? 'circle' : null;

      if (tool === 'fill') {
        if (inBounds(raw)) fillTool(p.x, p.y, color);
        return;
      }

      let st: GestureState = {
        mode: 'none',
        kind,
        start: p,
        last: p,
        color,
        erase,
        pointerId: e.pointerId,
      };

      if (tool === 'pencil' || tool === 'eraser') {
        st = { ...st, mode: 'live' };
        ed.begin();
        ed.paintBetween(p.x, p.y, p.x, p.y, color, erase, symH, symV);
      } else if (kind) {
        st = { ...st, mode: 'shape', kind };
        ed.begin();
        ed.previewShape(kind, p.x, p.y, p.x, p.y, color, symH, symV);
      } else if (tool === 'move') {
        st = { ...st, mode: 'move' };
        ed.begin();
        ed.previewMove(0, 0);
      } else {
        return;
      }

      gestureRef.current = st;
      setDragging(true);
      try {
        canvasRef.current?.setPointerCapture(e.pointerId);
      } catch {
        /* capture unsupported; clicks still work */
      }
      requestRender();
    },
    [
      editorRef, fillTool, inBounds, sampleAt, requestRender, symH, symV, toPx, tool,
    ],
  );

  const moveGesture = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const g = gestureRef.current;
      if (g.mode === 'none') return;
      const ed = editorRef.current;
      const raw = toPx(e.clientX, e.clientY);
      if (!ed || !raw) return;
      const p = clampPoint(raw);

      if (g.mode === 'live') {
        const last = inBounds(g.last) ? g.last : clampPoint(g.last);
        ed.paintBetween(last.x, last.y, p.x, p.y, g.color, g.erase, symH, symV);
        g.last = inBounds(raw) ? raw : p;
      } else if (g.mode === 'shape' && g.kind) {
        ed.previewShape(g.kind, g.start.x, g.start.y, p.x, p.y, g.color, symH, symV);
        g.last = p;
      } else if (g.mode === 'move') {
        ed.previewMove(p.x - g.start.x, p.y - g.start.y);
        g.last = p;
      }
      requestRender();
    },
    [editorRef, inBounds, requestRender, symH, symV, toPx],
  );

  const endGesture = useCallback(
    (commitIt: boolean) => {
      const g = gestureRef.current;
      if (g.mode === 'none') return;
      const ed = editorRef.current;
      if (commitIt) {
        if (g.mode === 'shape' && g.kind) {
          ed.previewShape(g.kind, g.start.x, g.start.y, g.last.x, g.last.y, g.color, symH, symV);
        }
        if (ed.commit() && !g.erase) recordRecent(g.color);
      } else {
        ed.cancel();
      }
      gestureRef.current = IDLE;
      setDragging(false);
      try {
        canvasRef.current?.releasePointerCapture(g.pointerId);
      } catch {
        /* already released */
      }
      requestRender();
    },
    [editorRef, recordRecent, requestRender, symH, symV],
  );

  /* Register a global Escape handler that cancels an open gesture. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      if (gestureRef.current.mode !== 'none') endGesture(false);
    };
    window.addEventListener('keydown', onKey);
    const fn = (): void => {
      if (gestureRef.current.mode !== 'none') endGesture(false);
    };
    studio.registerCancel(fn);
    return () => {
      window.removeEventListener('keydown', onKey);
      studio.registerCancel(null);
    };
  }, [endGesture, studio]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>): void => {
    if (e.button !== 0 && e.button !== 2) return;
    const color = e.button === 2 ? secondary : primary;
    startGesture(e, color, tool === 'eraser');
  };

  const onPointerLeave = (): void => {
    setHoverPx(null);
  };

  const cursor =
    tool === 'move'
      ? dragging
        ? 'grabbing'
        : 'grab'
      : tool === 'eyedropper'
        ? 'pointer'
        : 'crosshair';

  return (
    <div
      ref={containerRef}
      className="relative flex min-h-0 min-w-0 flex-1 overflow-auto bg-base-deep/60 p-4"
    >
      <canvas
        ref={canvasRef}
        className="m-auto rounded-sm shadow-[0_10px_50px_rgba(0,0,0,0.55)] ring-1 ring-white/10"
        style={{ cursor, touchAction: 'none', imageRendering: 'pixelated' }}
        onPointerDown={onPointerDown}
        onPointerMove={(e) => {
          const p = toPx(e.clientX, e.clientY);
          if (p) {
            setHoverPx((prev) => (prev && prev.x === p.x && prev.y === p.y ? prev : p));
          }
          moveGesture(e);
        }}
        onPointerUp={(e) => {
          if (gestureRef.current.mode !== 'none') {
            e.preventDefault();
            endGesture(true);
          }
        }}
        onPointerCancel={() => endGesture(false)}
        onPointerLeave={onPointerLeave}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="Drawing canvas"
        role="img"
      />
    </div>
  );
}
