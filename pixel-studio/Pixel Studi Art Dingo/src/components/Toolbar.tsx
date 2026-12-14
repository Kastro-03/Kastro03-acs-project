import {
  Brush,
  Eraser,
  PaintBucket,
  Pipette,
  Spline,
  Square,
  Circle,
  Move,
  Grid3X3,
  Repeat,
  ArrowLeftRight,
  Trash2,
} from 'lucide-react';
import type { ToolId } from '../types';
import { TOOLS } from '../types';
import type { StudioApi } from '../hooks/useStudio';

const ICONS: Record<ToolId, React.ComponentType<{ size?: number | string; className?: string }>> = {
  pencil: Brush,
  eraser: Eraser,
  fill: PaintBucket,
  eyedropper: Pipette,
  line: Spline,
  rect: Square,
  circle: Circle,
  move: Move,
};

function ToolButton({
  id,
  label,
  shortcut,
  active,
  onClick,
  Icon,
}: {
  id: string;
  label: string;
  shortcut: string;
  active: boolean;
  onClick: () => void;
  Icon: React.ComponentType<{ size?: number | string; className?: string }>;
}) {
  return (
    <button
      className={`icon-btn flex h-10 w-10 flex-col items-center justify-center gap-0.5 ${
        active ? 'bg-accent/20 text-accent-bright ring-1 ring-accent/40' : ''
      }`}
      onClick={onClick}
      title={`${label} (${shortcut})`}
      aria-label={label}
      aria-pressed={active}
      data-tool={id}
    >
      <Icon size={17} />
      <span className="text-[8px] font-medium leading-none text-zinc-500">{shortcut}</span>
    </button>
  );
}

export function Toolbar({ studio }: { studio: StudioApi }) {
  const {
    tool, setTool, showGrid, setShowGrid, symH, setSymH, symV, setSymV,
    swapColors, clearCanvas,
  } = studio;

  return (
    <nav
      className="flex h-full w-16 shrink-0 flex-col items-center gap-1.5 overflow-y-auto border-r border-edge bg-panel py-3"
      aria-label="Toolbar"
    >
      {TOOLS.map((t) => {
        const Icon = ICONS[t.id];
        return (
          <ToolButton
            key={t.id}
            id={t.id}
            label={t.label}
            shortcut={t.shortcut}
            active={tool === t.id}
            onClick={() => setTool(t.id)}
            Icon={Icon}
          />
        );
      })}

      <div className="my-2 h-px w-8 bg-edge" aria-hidden />

      <button
        className={`icon-btn h-10 w-10 ${showGrid ? 'bg-accent/15 text-accent-bright ring-1 ring-accent/30' : ''}`}
        onClick={() => setShowGrid(!showGrid)}
        title="Grid (G)"
        aria-pressed={showGrid}
        aria-label="Toggle grid"
      >
        <Grid3X3 size={17} />
      </button>
      <button
        className={`icon-btn h-10 w-10 ${symH ? 'bg-accent/15 text-accent-bright ring-1 ring-accent/30' : ''}`}
        onClick={() => setSymH(!symH)}
        title="Horizontal symmetry"
        aria-pressed={symH}
        aria-label="Toggle horizontal symmetry (mirror along vertical axis)"
      >
        <Repeat size={17} />
      </button>
      <button
        className="icon-btn mt-auto h-10 w-10"
        onClick={swapColors}
        title="Swap colors (X)"
        aria-label="Swap primary and secondary colors"
      >
        <ArrowLeftRight size={17} />
      </button>
      <button
        className="icon-btn h-10 w-10 hover:bg-rose-500/15 hover:text-rose-300"
        onClick={clearCanvas}
        title="Clear canvas"
        aria-label="Clear the whole canvas"
      >
        <Trash2 size={17} />
      </button>
    </nav>
  );
}
