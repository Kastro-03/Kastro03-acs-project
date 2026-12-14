import { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Check,
  FlipHorizontal,
  FlipVertical,
  Grid3X3,
  Trash2,
  ArrowLeftRight,
  Plus,
  X as XIcon,
} from 'lucide-react';
import type { EditorColor, SupportedSize } from '../types';
import { SUPPORTED_SIZES } from '../types';
import { PRESET_PALETTES } from '../utils/presets';
import { blitArtwork, drawChecker } from '../utils/render';
import type { StudioApi } from '../hooks/useStudio';

function ColorSwatch({
  color,
  active,
  label,
  onClick,
}: {
  color: EditorColor;
  active?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={`group relative h-7 w-7 shrink-0 rounded-md border transition-transform duration-100 hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        active ? 'ring-2 ring-accent-bright border-accent' : 'border-edge'
      }`}
      style={
        color.a < 1
          ? { backgroundColor: color.hex, backgroundImage: 'repeating-conic-gradient(#3f3f46 0% 25%, #18181b 0% 50%)', backgroundSize: '8px 8px' }
          : { backgroundColor: color.hex }
      }
      aria-label={label}
      title={`${color.hex} @ ${Math.round(color.a * 100)}%`}
      onClick={onClick}
      tabIndex={0}
    >
      {active ? (
        <span className="absolute -inset-1 rounded-lg border border-accent/50 pointer-events-none" />
      ) : null}
    </button>
  );
}

function PreviewCanvas({ pixels, size, version }: { pixels: Uint8ClampedArray; size: number; version: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [scale, setScale] = useState(3);

  useEffect(() => {
    setScale(Math.max(1, Math.min(6, Math.floor(96 / size))));
  }, [size]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const w = size * scale;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== w) canvas.height = w;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawChecker(ctx, w, w, 8);
    blitArtwork(ctx, pixels, size, scale);
  }, [pixels, size, scale, version]);

  return (
    <canvas
      ref={ref}
      className="mx-auto rounded-md border border-edge"
      style={{ imageRendering: 'pixelated', width: 'auto', height: 'auto', maxWidth: '100%' }}
      aria-label="Artwork preview"
      role="img"
    />
  );
}

function PaletteSection({
  title,
  colors,
  activeSlot,
  onPick,
  canRemove,
  onRemove,
  empty,
}: {
  title: string;
  colors: EditorColor[];
  activeSlot: 'primary' | 'secondary';
  onPick: (c: EditorColor) => void;
  canRemove?: boolean;
  onRemove?: (index: number) => void;
  empty?: string;
}) {
  if (colors.length === 0) {
    return (
      <section>
        <h3 className="section-title">{title}</h3>
        <p className="text-[11px] text-zinc-600">{empty ?? 'Empty'}</p>
      </section>
    );
  }
  return (
    <section>
      <h3 className="section-title">{title}</h3>
      <div className="flex flex-wrap gap-1.5" role="listbox" aria-label={title}>
        {colors.map((c, i) => (
          <span key={`${c.hex}-${i}`} className="group relative">
            <ColorSwatch color={c} label={`${title} color ${i + 1}: ${c.hex}`} onClick={() => onPick(c)} />
            {canRemove ? (
              <button
                className="absolute -right-1.5 -top-1.5 hidden group-hover:flex h-3.5 w-3.5 items-center justify-center rounded-full bg-rose-600 text-white group-focus-within:flex"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove?.(i);
                }}
                aria-label={`Remove ${c.hex} from ${title}`}
                tabIndex={-1}
              >
                <XIcon size={8} />
              </button>
            ) : null}
          </span>
        ))}
      </div>
    </section>
  );
}

export function RightPanel({ studio }: { studio: StudioApi }) {
  const {
    editorRef, version, primary, secondary, activeSlot,
    setActiveSlot, setPrimary, setSecondary, swapColors,
    setColorActive, recordRecent, recent, palette, addPaletteColor, removePaletteColor,
    showGrid, setShowGrid, symH, setSymH, symV, setSymV,
    clearCanvas, resizeCanvas,
  } = studio;

  const ed = editorRef.current;
  const [alpha, setAlpha] = useState(100);
  const [copied, setCopied] = useState(false);

  // Keep local alpha input in sync when color changes externally.
  useEffect(() => {
    if (activeSlot === 'primary') setAlpha(Math.round(primary.a * 100));
    else setAlpha(Math.round(secondary.a * 100));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primary, secondary, activeSlot, version]);

  const currentColor = activeSlot === 'primary' ? primary : secondary;

  const updateAlpha = (v: number): void => {
    const clamped = Math.max(0, Math.min(100, v));
    setAlpha(clamped);
    const c: EditorColor = { ...currentColor, a: clamped / 100 };
    if (activeSlot === 'primary') setPrimary(c);
    else setSecondary(c);
  };

  const pick = (c: EditorColor): void => {
    setColorActive(c);
    recordRecent(c);
  };

  const copyHex = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(currentColor.hex.toUpperCase());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col gap-5 overflow-y-auto border-l border-edge bg-panel px-4 py-4">
      {/* Preview */}
      <section>
        <h3 className="section-title">Preview</h3>
        <div className="flex items-center justify-center">
          <PreviewCanvas pixels={ed.pixels} size={ed.size} version={version} />
        </div>
        <p className="mt-1.5 text-center text-[11px] text-zinc-500">
          {ed.size} × {ed.size} px
        </p>
      </section>

      {/* Colors */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="section-title mb-0">Colors</h3>
          <button className="btn h-7 gap-1 px-2 text-[11px]" onClick={swapColors} title="Swap colors (X)">
            <ArrowLeftRight size={12} />
            Swap
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(['primary', 'secondary'] as const).map(slot => (
            <button
              key={slot}
              className={`flex items-center gap-2 rounded-lg border p-2 transition-colors ${
                activeSlot === slot ? 'border-accent/60 bg-accent/10' : 'border-edge bg-base-deep/50 hover:border-zinc-600'
              }`}
              onClick={() => setActiveSlot(slot)}
              aria-pressed={activeSlot === slot}
              aria-label={`${slot} color ${slot === 'primary' ? primary.hex : secondary.hex}`}
            >
              <span
                className="h-8 w-8 shrink-0 rounded-md border border-white/15"
                style={
                  (slot === 'primary' ? primary : secondary).a < 1
                    ? {
                        backgroundColor: (slot === 'primary' ? primary : secondary).hex,
                        backgroundImage: 'repeating-conic-gradient(#3f3f46 0% 25%, #18181b 0% 50%)',
                        backgroundSize: '8px 8px',
                      }
                    : { backgroundColor: (slot === 'primary' ? primary : secondary).hex }
                }
              />
              <span className="flex flex-col items-start">
                <span className="text-[10px] uppercase tracking-wide text-zinc-500">
                  {slot === 'primary' ? 'Fill' : 'Stroke'}
                </span>
                <span className="font-mono text-[11px] text-zinc-300">{(slot === 'primary' ? primary : secondary).hex}</span>
              </span>
            </button>
          ))}
        </div>
        <label className="mt-3 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
          Opacity
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={alpha}
            onChange={(e) => updateAlpha(Number(e.target.value))}
            className="w-32 accent-accent"
            aria-label={`Opacity for ${activeSlot} color`}
          />
          <span className="w-9 text-right font-mono text-[11px]">{alpha}%</span>
        </label>
        <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-zinc-500">
          <span>{currentColor.hex.toUpperCase()} · {alpha}%</span>
          <button className="btn h-6 px-1.5 text-[10px]" onClick={() => void copyHex()} title="Copy hex to clipboard">
            {copied ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </section>

      {/* Presets */}
      {(PRESET_PALETTES as (typeof PRESET_PALETTES)[number][]).map((p) => (
        <PaletteSection
          key={p.id}
          title={p.name}
          colors={p.colors}
          activeSlot={activeSlot}
          onPick={pick}
        />
      ))}

      {/* Recent */}
      <PaletteSection
        title="Recent colors"
        colors={recent}
        activeSlot={activeSlot}
        onPick={pick}
        empty="Colors you use will appear here."
      />

      {/* Custom palette */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="section-title mb-0">Custom palette</h3>
          <button
            className="btn h-6 px-1.5 text-[10px]"
            onClick={() => {
              addPaletteColor(currentColor);
            }}
            title="Add active color to custom palette"
          >
            <Plus size={11} />
            Add
          </button>
        </div>
        <PaletteSection
          title=""
          colors={palette}
          activeSlot={activeSlot}
          onPick={pick}
          canRemove
          onRemove={removePaletteColor}
          empty="No custom colors yet."
        />
      </section>

      {/* Canvas settings */}
      <section>
        <h3 className="section-title">Canvas</h3>
        <label className="flex items-center justify-between gap-2 text-xs text-zinc-300">
          Size
          <select
            className="field w-auto py-1 text-xs"
            value={ed.size}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (SUPPORTED_SIZES.includes(n as SupportedSize)) resizeCanvas(n);
            }}
            aria-label="Canvas size"
          >
            {SUPPORTED_SIZES.map((s) => (
              <option key={s} value={s}>
                {s} × {s}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-2 flex items-center justify-between gap-2 text-xs text-zinc-300">
          <span className="flex items-center gap-1.5">
            <Grid3X3 size={13} /> Grid
          </span>
          <input
            type="checkbox"
            checked={showGrid}
            onChange={(e) => setShowGrid(e.target.checked)}
            className="accent-accent"
            aria-label="Toggle grid"
          />
        </label>
        <label className="mt-2 flex items-center justify-between gap-2 text-xs text-zinc-300">
          <span className="flex items-center gap-1.5">
            <FlipVertical size={13} /> Horizontal symmetry
          </span>
          <input
            type="checkbox"
            checked={symH}
            onChange={(e) => setSymH(e.target.checked)}
            className="accent-accent"
            aria-label="Toggle horizontal symmetry (mirrors across vertical axis)"
          />
        </label>
        <label className="mt-2 flex items-center justify-between gap-2 text-xs text-zinc-300">
          <span className="flex items-center gap-1.5">
            <FlipHorizontal size={13} /> Vertical symmetry
          </span>
          <input
            type="checkbox"
            checked={symV}
            onChange={(e) => setSymV(e.target.checked)}
            className="accent-accent"
            aria-label="Toggle vertical symmetry (mirrors across horizontal axis)"
          />
        </label>
        <button
          className="btn mt-3 w-full border-rose-400/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
          onClick={clearCanvas}
        >
          <Trash2 size={13} /> Clear canvas
        </button>
      </section>
    </aside>
  );
}
