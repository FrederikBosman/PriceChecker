/** Recent conversions list. Pure, no React. */
import { MODES, type ModeId } from './convert';

export const MAX_HISTORY = 10;

export interface HistoryEntry {
  modeId: ModeId;
  /** The raw input string, so tapping the entry restores it exactly. */
  input: string;
  /** Formatted output, e.g. "R 82.34". */
  output: string;
  /** Epoch ms. */
  at: number;
}

const MODE_IDS = new Set<string>(MODES.map((m) => m.id));

export function isModeId(v: unknown): v is ModeId {
  return typeof v === 'string' && MODE_IDS.has(v);
}

function isEntry(v: unknown): v is HistoryEntry {
  if (v === null || typeof v !== 'object') return false;
  const e = v as Record<string, unknown>;
  return (
    isModeId(e.modeId) &&
    typeof e.input === 'string' &&
    typeof e.output === 'string' &&
    typeof e.at === 'number'
  );
}

export function isHistory(v: unknown): v is HistoryEntry[] {
  return Array.isArray(v) && v.every(isEntry);
}

/**
 * Adds an entry to the front. An existing entry with the same mode and input
 * is moved to the top instead of duplicated. Keeps at most MAX_HISTORY.
 */
export function addToHistory(history: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  const rest = history.filter((h) => !(h.modeId === entry.modeId && h.input === entry.input));
  return [entry, ...rest].slice(0, MAX_HISTORY);
}
