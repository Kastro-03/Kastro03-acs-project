import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

/**
 * Accessible modal: closes on backdrop click and Escape, traps focus while
 * open, and always returns focus to the invoking element on close.
 *
 * The mount behavior (initial focus, Escape/Tab listeners, focus restore)
 * runs exactly once per open — it must NOT re-run when the parent re-renders
 * and re-creates callbacks, or it would steal focus to the Close button
 * mid-interaction (which, e.g., turns an Enter key-up into a stray click).
 */
export function Dialog({ title, onClose, children, footer, wide = false }: DialogProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  // Keep the latest onClose in a ref so the mount-only effect below never
  // needs it as a dependency.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const restoreTarget = document.activeElement as HTMLElement | null;

    const focusables = (): HTMLElement[] => {
      const root = panelRef.current;
      if (!root) return [];
      return Array.from(
        root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
    };

    (focusables()[0] ?? panelRef.current)?.focus();

    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab') {
        const items = focusables();
        if (items.length === 0) {
          e.preventDefault();
          panelRef.current?.focus();
          return;
        }
        const idx = items.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && (idx <= 0)) {
          e.preventDefault();
          items[items.length - 1].focus();
        } else if (!e.shiftKey && idx === items.length - 1) {
          e.preventDefault();
          items[0].focus();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      restoreTarget?.focus?.();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`max-h-[85vh] w-full ${
          wide ? 'max-w-2xl' : 'max-w-md'
        } flex flex-col overflow-hidden rounded-xl border border-edge bg-panel shadow-2xl`}
      >
        <div className="flex items-center justify-between border-b border-edge px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
          <button className="icon-btn h-7 w-7" onClick={() => onCloseRef.current()} aria-label="Close dialog">
            <X size={14} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer ? <div className="border-t border-edge px-4 py-3">{footer}</div> : null}
      </div>
    </div>
  );
}

interface ConfirmProps {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({ title, message, confirmLabel = 'Delete', onConfirm, onClose }: ConfirmProps) {
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn bg-rose-500/20 text-rose-200 border-rose-400/40 hover:bg-rose-500/30"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <p className="text-xs leading-relaxed text-slate-300">{message}</p>
    </Dialog>
  );
}
