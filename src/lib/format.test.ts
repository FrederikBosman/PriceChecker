import { describe, expect, it } from 'vitest';
import {
  formatAge,
  formatMoney,
  formatNumber,
  formatShortDate,
  parseNumber,
  sanitizeNumberInput,
} from './format';

describe('parseNumber', () => {
  it('accepts a comma decimal', () => expect(parseNumber('4,99')).toBe(4.99));
  it('accepts a dot decimal', () => expect(parseNumber('4.99')).toBe(4.99));
  it('returns null for empty', () => expect(parseNumber('')).toBeNull());
  it('returns null for a lone dot', () => expect(parseNumber('.')).toBeNull());
  it('returns null for letters', () => expect(parseNumber('abc')).toBeNull());
  it('ignores non-number characters', () => expect(parseNumber('$ 12.5')).toBe(12.5));
  it('handles a trailing separator', () => expect(parseNumber('3.')).toBe(3));
  it('ignores a minus sign (never negative)', () => expect(parseNumber('-5')).toBe(5));
  it('caps very large numbers to a finite value', () => {
    const n = parseNumber('9'.repeat(400));
    expect(n).not.toBeNull();
    expect(Number.isFinite(n!)).toBe(true);
    expect(n).toBe(999_999_999_999);
  });
});

describe('sanitizeNumberInput', () => {
  it('keeps only the first decimal separator', () =>
    expect(sanitizeNumberInput('1.2.3')).toBe('1.23'));
  it('normalises comma to dot', () => expect(sanitizeNumberInput('4,99')).toBe('4.99'));
  it('drops letters', () => expect(sanitizeNumberInput('a1b2')).toBe('12'));
});

describe('en-ZA formatting', () => {
  it('groups thousands with spaces and uses a dot decimal', () => {
    expect(formatNumber(1234.56)).toBe('1 234.56');
    expect(formatNumber(1234567.5)).toBe('1 234 567.50');
  });
  it('formats rand with a space after R', () =>
    expect(formatMoney(1234.56, 'ZAR')).toBe('R 1 234.56'));
  it('formats dollars', () => expect(formatMoney(3.3, 'USD')).toBe('$ 3.30'));
  it('formats zero, NaN, Infinity and negatives as 0.00', () => {
    expect(formatMoney(0, 'ZAR')).toBe('R 0.00');
    expect(formatMoney(NaN, 'ZAR')).toBe('R 0.00');
    expect(formatMoney(Infinity, 'ZAR')).toBe('R 0.00');
    expect(formatMoney(-4, 'ZAR')).toBe('R 0.00');
  });
  it('rounds to two decimals', () => expect(formatNumber(36.3763)).toBe('36.38'));
});

describe('dates', () => {
  const now = new Date(2026, 11, 3, 12, 0).getTime();
  it('formatAge', () => {
    expect(formatAge(now - 10_000, now)).toBe('just now');
    expect(formatAge(now - 5 * 60_000, now)).toBe('5 min ago');
    expect(formatAge(now - 2 * 3_600_000, now)).toBe('2 h ago');
    expect(formatAge(now - 3 * 86_400_000, now)).toBe('3 d ago');
  });
  it('formatShortDate', () => expect(formatShortDate(now)).toBe('3 Dec'));
});
