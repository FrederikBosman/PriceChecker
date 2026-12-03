/**
 * Pure parsing and formatting helpers. No React or DOM code in here.
 */
import type { Currency } from './convert';

/** Max characters kept in a price field, which keeps numbers sane. */
export const MAX_INPUT_LENGTH = 12;

/**
 * Cleans raw keyboard input: keeps digits and one decimal separator (`.` or `,`,
 * normalised to `.`). Anything else is dropped.
 */
export function sanitizeNumberInput(raw: string): string {
  let out = '';
  let seenDecimal = false;
  for (const ch of raw) {
    if (ch >= '0' && ch <= '9') {
      out += ch;
    } else if ((ch === '.' || ch === ',') && !seenDecimal) {
      out += '.';
      seenDecimal = true;
    }
    if (out.length >= MAX_INPUT_LENGTH) break;
  }
  return out;
}

/**
 * Parses a user-entered number. Accepts `.` or `,` as decimal separator.
 * Returns null for empty / meaningless input. Never returns NaN, Infinity or a negative.
 */
export function parseNumber(raw: string): number | null {
  const cleaned = sanitizeNumberInput(raw.trim());
  if (cleaned === '' || cleaned === '.') return null;
  const n = Number(cleaned.endsWith('.') ? cleaned.slice(0, -1) : cleaned);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

const CURRENCY_SYMBOL: Record<Currency, string> = {
  USD: '$',
  ZAR: 'R',
};

const numberFormat = new Intl.NumberFormat('en-ZA', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats a number with en-ZA digit grouping (spaces) and a `.` decimal point:
 * 1234.56 → "1 234.56". en-ZA's ICU data uses `,` as the decimal mark, which
 * reads badly next to US prices, so we force `.`.
 * Group separators are normal spaces so the output is predictable.
 */
export function formatNumber(n: number): string {
  const safe = Number.isFinite(n) && n > 0 ? n : 0;
  return numberFormat
    .formatToParts(safe)
    .map((p) => {
      if (p.type === 'decimal') return '.';
      if (p.type === 'group') return ' ';
      return p.value;
    })
    .join('');
}

/** "R 1 234.56" or "$ 12.00". */
export function formatMoney(n: number, currency: Currency): string {
  return `${CURRENCY_SYMBOL[currency]} ${formatNumber(n)}`;
}

/** Compact form for inline text: "R1 234.56", "$3.30". */
export function formatMoneyCompact(n: number, currency: Currency): string {
  return `${CURRENCY_SYMBOL[currency]}${formatNumber(n)}`;
}

export function currencySymbol(currency: Currency): string {
  return CURRENCY_SYMBOL[currency];
}

/** Formats a rate with 2–4 decimals, e.g. 16.5234 → "16.52". */
export function formatRate(rate: number): string {
  return Number.isFinite(rate) ? rate.toFixed(2) : '—';
}

/** "just now", "5 min ago", "2 h ago", "3 d ago". */
export function formatAge(fetchedAt: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - fetchedAt);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "3 Dec" */
export function formatShortDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "14:05" */
export function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
