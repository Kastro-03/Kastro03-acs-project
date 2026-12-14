import { useEffect, useMemo, useRef } from 'react';
import { blitArtwork, drawChecker } from '../utils/render';

interface ThumbProps {
  pixels: Uint8ClampedArray;
  size: number;
  target?: number;
  className?: string;
}

/** Renders an artwork snapshot to a small canvas (nearest neighbor). */
export function Thumb({ pixels, size, target = 48, className = '' }: ThumbProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  const scale = useMemo(
    () => Math.max(1, Math.min(8, Math.floor(target / size))),
    [size, target],
  );

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const px = size * scale;
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawChecker(ctx, px, px, 6);
    blitArtwork(ctx, pixels, size, scale);
  }, [pixels, size, scale]);

  return (
    <canvas
      ref={ref}
      className={`rounded-md border border-edge ${className}`}
      style={{
        imageRendering: 'pixelated',
        width: '100%',
        height: '100%',
        minWidth: 0,
        maxWidth: target,
      }}
      aria-hidden
    />
  );
}
