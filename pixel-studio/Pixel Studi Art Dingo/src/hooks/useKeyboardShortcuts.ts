import { useEffect } from 'react';
import type { StudioApi } from './useStudio';

function isTypingTarget(el: EventTarget | null): boolean {
  if (!el) return false;
  const node = el as HTMLElement;
  const tag = node.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    node.isContentEditable === true
  );
}

export interface ShortcutActions {
  hasDialog: boolean;
  onNew: () => void;
  onProjects: () => void;
  onExport: () => void;
  onHelp: () => void;
}

/**
 * Global keyboard shortcuts. Active while focus is on the page; suppressed
 * inside inputs and while dialogs are open (dialogs handle Enter/Escape themselves).
 */
export function useKeyboardShortcuts(studio: StudioApi, actions: ShortcutActions): void {
  const { hasDialog, onNew, onProjects, onExport, onHelp } = actions;

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (isTypingTarget(e.target)) return;

      const mod = e.ctrlKey || e.metaKey;

      // --- modifier combos -------------------------------------------------
      if (mod && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        studio.undo();
        return;
      }
      if (mod && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        studio.redo();
        return;
      }
      if (mod && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        studio.saveNow();
        return;
      }

      // No plain-key shortcuts while a dialog is open.
      if (hasDialog) return;

      switch (e.key) {
        case '1': studio.setTool('pencil'); break;
        case '2': studio.setTool('eraser'); break;
        case '3': studio.setTool('fill'); break;
        case '4': studio.setTool('eyedropper'); break;
        case '5': studio.setTool('line'); break;
        case '6': studio.setTool('rect'); break;
        case '7': studio.setTool('circle'); break;
        case '8': studio.setTool('move'); break;
        case 'b': case 'B': studio.setTool('pencil'); break;
        case 'e': case 'E': studio.setTool('eraser'); break;
        case 'f': case 'F': studio.setTool('fill'); break;
        case 'i': case 'I': studio.setTool('eyedropper'); break;
        case 'l': case 'L': studio.setTool('line'); break;
        case 'r': case 'R': studio.setTool('rect'); break;
        case 'c': case 'C': studio.setTool('circle'); break;
        case 'm': case 'M': studio.setTool('move'); break;
        case 'g': case 'G': studio.setShowGrid(!studio.showGrid); break;
        case 'x': case 'X': studio.swapColors(); break;
        case '+': case '=': studio.zoomIn(); break;
        case '-': case '_': studio.zoomOut(); break;
        case 'Escape': studio.cancelOpenGesture(); break;
        default:
          // Dialog open/close helpers (top bar shortcuts).
          if (e.altKey) {
            switch (e.key) {
              case 'n': e.preventDefault(); onNew(); break;
              case 'p': e.preventDefault(); onProjects(); break;
              case 'e': e.preventDefault(); onExport(); break;
              case 'h': e.preventDefault(); onHelp(); break;
            }
          }
          break;
      }
    };

    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [studio, hasDialog, onNew, onProjects, onExport, onHelp]);
}
