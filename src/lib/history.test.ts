import { describe, expect, it } from 'vitest';
import { MAX_HISTORY, addToHistory, isHistory, type HistoryEntry } from './history';
import { taxPercent } from './tax';

const entry = (input: string, at = 0): HistoryEntry => ({
  modeId: 'usd-zar',
  input,
  output: 'R 1.00',
  at,
});

describe('history', () => {
  it('adds to the front and caps the list', () => {
    let h: HistoryEntry[] = [];
    for (let i = 0; i < 15; i++) h = addToHistory(h, entry(String(i), i));
    expect(h).toHaveLength(MAX_HISTORY);
    expect(h[0]!.input).toBe('14');
  });
  it('moves a repeat to the top instead of duplicating', () => {
    const h = addToHistory([entry('2', 1), entry('1', 0)], entry('1', 5));
    expect(h.map((e) => e.input)).toEqual(['1', '2']);
  });
  it('validates stored data', () => {
    expect(isHistory([entry('1')])).toBe(true);
    expect(isHistory([{ modeId: 'bogus', input: '1', output: 'x', at: 0 }])).toBe(false);
    expect(isHistory('nope')).toBe(false);
  });
});

describe('taxPercent', () => {
  it('resolves presets, none and custom', () => {
    expect(taxPercent('none', 5)).toBe(0);
    expect(taxPercent('8', null)).toBe(8);
    expect(taxPercent('custom', 8.25)).toBe(8.25);
    expect(taxPercent('custom', null)).toBe(0);
    expect(taxPercent('custom', 99)).toBe(30);
  });
});
