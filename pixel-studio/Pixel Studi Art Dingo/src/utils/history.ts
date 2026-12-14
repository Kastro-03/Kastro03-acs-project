import type { Snapshot } from '../types';

/**
 * Undo/redo stack of immutable snapshots. History entries are only ever
 * created from dedicated copies, so live buffers are never aliased by the
 * stacks. Capped so memory stays bounded on large canvases.
 */
const HISTORY_LIMIT = 100;

export class History {
  private past: Snapshot[] = [];
  private future: Snapshot[] = [];

  /** Record `prev` (the state before a change) as a new undo entry. */
  push(prev: Snapshot): void {
    this.past.push(prev);
    if (this.past.length > HISTORY_LIMIT) this.past.shift();
    this.future.length = 0;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  clear(): void {
    this.past.length = 0;
    this.future.length = 0;
  }

  /**
   * Undo: store the current snapshot on the redo stack and return the state
   * to restore. Returns null when there is nothing to undo.
   */
  undo(current: Snapshot): Snapshot | null {
    const prev = this.past.pop();
    if (!prev) return null;
    this.future.push({ pixels: current.pixels.slice(), size: current.size });
    return prev;
  }

  /** Redo: store the current snapshot on the undo stack and return the state to restore. */
  redo(current: Snapshot): Snapshot | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push({ pixels: current.pixels.slice(), size: current.size });
    return next;
  }
}
