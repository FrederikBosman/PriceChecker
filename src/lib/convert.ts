/**
 * Pure conversion logic: unit constants, the conversion mode table and formulas.
 * No React or DOM code in here.
 */

export const KG_PER_LB = 0.45359237;
export const G_PER_OZ = 28.349523125;
export const L_PER_US_GAL = 3.785411784;
export const ML_PER_US_FL_OZ = 29.5735295625;

/** Currencies the app knows about. Add more here (and in format.ts) later. */
export type Currency = 'USD' | 'ZAR';

/** One value shown on the secondary line, e.g. "$3.30/kg". */
export interface SecondaryValue {
  value: number;
  currency: Currency;
  /** Unit suffix, e.g. "/kg". Empty string for a plain amount. */
  unit: string;
}

export type ModeId = 'usd-zar' | 'lb-kg' | 'oz-100g' | 'gal-l' | 'floz-100ml' | 'zar-usd';

export interface ConversionMode {
  id: ModeId;
  /** Short label for the tab. */
  tabLabel: string;
  inputCurrency: Currency;
  outputCurrency: Currency;
  /** Label beside the input, e.g. "$ per lb". */
  inputLabel: string;
  /** Label under the result, e.g. "R per kg". */
  outputLabel: string;
  /** Whether US sales tax applies (input is a US price). */
  taxable: boolean;
  /** Primary conversion. `price` is in inputCurrency, `rate` is rand per 1 USD. */
  convert: (price: number, rate: number) => number;
  /** Optional extra values for the secondary line. */
  secondary?: (price: number, rate: number) => SecondaryValue[];
}

/* ---------- Formulas (r = rand per 1 USD) ---------- */

export const usdToZar = (usd: number, r: number): number => usd * r;
export const zarToUsd = (zar: number, r: number): number => zar / r;

/** R/kg = ($/lb × r) / 0.45359237 */
export const perLbToRandPerKg = (usdPerLb: number, r: number): number => (usdPerLb * r) / KG_PER_LB;

/** R/100g = ($/oz × r × 100) / 28.349523125 */
export const perOzToRandPer100g = (usdPerOz: number, r: number): number =>
  (usdPerOz * r * 100) / G_PER_OZ;

/** R/L = ($/gal × r) / 3.785411784 */
export const perGalToRandPerL = (usdPerGal: number, r: number): number =>
  (usdPerGal * r) / L_PER_US_GAL;

/** R/100ml = ($/fl oz × r × 100) / 29.5735295625 */
export const perFlOzToRandPer100ml = (usdPerFlOz: number, r: number): number =>
  (usdPerFlOz * r * 100) / ML_PER_US_FL_OZ;

/* ---------- Mode table ---------- */

export const MODES: ConversionMode[] = [
  {
    id: 'usd-zar',
    tabLabel: '$ → R',
    inputCurrency: 'USD',
    outputCurrency: 'ZAR',
    inputLabel: '$',
    outputLabel: 'R',
    taxable: true,
    convert: usdToZar,
  },
  {
    id: 'lb-kg',
    tabLabel: '$/lb → R/kg',
    inputCurrency: 'USD',
    outputCurrency: 'ZAR',
    inputLabel: '$ per lb',
    outputLabel: 'R per kg',
    taxable: true,
    convert: perLbToRandPerKg,
    secondary: (p, r) => [
      { value: p / KG_PER_LB, currency: 'USD', unit: '/kg' },
      { value: p * r, currency: 'ZAR', unit: '/lb' },
    ],
  },
  {
    id: 'oz-100g',
    tabLabel: '$/oz → R/100g',
    inputCurrency: 'USD',
    outputCurrency: 'ZAR',
    inputLabel: '$ per oz',
    outputLabel: 'R per 100 g',
    taxable: true,
    convert: perOzToRandPer100g,
    secondary: (p, r) => [{ value: perOzToRandPer100g(p, r) * 10, currency: 'ZAR', unit: '/kg' }],
  },
  {
    id: 'gal-l',
    tabLabel: '$/gal → R/L',
    inputCurrency: 'USD',
    outputCurrency: 'ZAR',
    inputLabel: '$ per gallon',
    outputLabel: 'R per litre',
    taxable: true,
    convert: perGalToRandPerL,
    secondary: (p) => [{ value: p / L_PER_US_GAL, currency: 'USD', unit: '/L' }],
  },
  {
    id: 'floz-100ml',
    tabLabel: '$/fl oz → R/100ml',
    inputCurrency: 'USD',
    outputCurrency: 'ZAR',
    inputLabel: '$ per fl oz',
    outputLabel: 'R per 100 ml',
    taxable: true,
    convert: perFlOzToRandPer100ml,
    secondary: (p, r) => [{ value: perFlOzToRandPer100ml(p, r) * 10, currency: 'ZAR', unit: '/L' }],
  },
  {
    id: 'zar-usd',
    tabLabel: 'R → $',
    inputCurrency: 'ZAR',
    outputCurrency: 'USD',
    inputLabel: 'R',
    outputLabel: '$',
    taxable: false,
    convert: zarToUsd,
  },
];

export const DEFAULT_MODE_ID: ModeId = 'usd-zar';

export function getMode(id: string): ConversionMode {
  return MODES.find((m) => m.id === id) ?? MODES[0]!;
}

/* ---------- Rate & tax helpers ---------- */

/** Effective rate = (manual ?? api) × (1 + fee%). Returns null if no base rate. */
export function effectiveRate(
  apiRate: number | null | undefined,
  manualRate: number | null | undefined,
  feePercent: number,
): number | null {
  const base = manualRate ?? apiRate;
  if (base == null || !Number.isFinite(base) || base <= 0) return null;
  const fee = Number.isFinite(feePercent) && feePercent > 0 ? feePercent : 0;
  return base * (1 + fee / 100);
}

/** Adds sales tax to a price. */
export function withTax(price: number, taxPercent: number): number {
  const t = Number.isFinite(taxPercent) && taxPercent > 0 ? taxPercent : 0;
  return price * (1 + t / 100);
}

/** Never let NaN, Infinity or negatives escape to the UI. */
export function safe(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export interface ConversionResult {
  value: number;
  secondary: SecondaryValue[];
}

/** Runs a mode with tax applied (if taxable), returning sanitized numbers. */
export function runConversion(
  mode: ConversionMode,
  price: number,
  rate: number,
  taxPercent: number,
): ConversionResult {
  const p = safe(mode.taxable ? withTax(price, taxPercent) : price);
  const r = safe(rate);
  if (p === 0 || r === 0) {
    return {
      value: 0,
      secondary: (mode.secondary?.(0, r || 1) ?? []).map((s) => ({ ...s, value: 0 })),
    };
  }
  return {
    value: safe(mode.convert(p, r)),
    secondary: (mode.secondary?.(p, r) ?? []).map((s) => ({ ...s, value: safe(s.value) })),
  };
}

/* ---------- Pack-size helper ---------- */

export type PackUnit = 'lb' | 'oz' | 'floz' | 'gal' | 'count';

export const PACK_UNITS: { id: PackUnit; label: string }[] = [
  { id: 'oz', label: 'oz' },
  { id: 'lb', label: 'lb' },
  { id: 'floz', label: 'fl oz' },
  { id: 'gal', label: 'gal' },
  { id: 'count', label: 'count' },
];

export interface PackResult {
  totalZar: number;
  perUnitZar: number;
  /** "kg", "L" or "item" */
  perUnitLabel: 'kg' | 'L' | 'item';
}

/** Total pack price (USD, tax applied by caller) + size → rand total and rand per kg / L / item. */
export function packConversion(
  totalUsd: number,
  size: number,
  unit: PackUnit,
  rate: number,
): PackResult {
  const totalZar = safe(totalUsd * rate);
  const s = safe(size);
  let base: number; // size expressed in kg, L or items
  let perUnitLabel: PackResult['perUnitLabel'];
  switch (unit) {
    case 'lb':
      base = s * KG_PER_LB;
      perUnitLabel = 'kg';
      break;
    case 'oz':
      base = (s * G_PER_OZ) / 1000;
      perUnitLabel = 'kg';
      break;
    case 'floz':
      base = (s * ML_PER_US_FL_OZ) / 1000;
      perUnitLabel = 'L';
      break;
    case 'gal':
      base = s * L_PER_US_GAL;
      perUnitLabel = 'L';
      break;
    case 'count':
      base = s;
      perUnitLabel = 'item';
      break;
  }
  return {
    totalZar,
    perUnitZar: base > 0 ? safe(totalZar / base) : 0,
    perUnitLabel,
  };
}
