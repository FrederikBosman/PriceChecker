import { describe, expect, it } from 'vitest';
import {
  MODES,
  effectiveRate,
  getMode,
  packConversion,
  perFlOzToRandPer100ml,
  perGalToRandPerL,
  perLbToRandPerKg,
  perOzToRandPer100g,
  runConversion,
  safe,
  usdToZar,
  withTax,
  zarToUsd,
} from './convert';

const close = (actual: number, expected: number) =>
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(0.01);

describe('formulas (hand-computed at r = 16.50)', () => {
  const r = 16.5;

  it('$ → R', () => close(usdToZar(4.99, r), 82.34)); // 4.99 × 16.5 = 82.335
  it('R → $', () => close(zarToUsd(100, r), 6.06)); // 100 / 16.5 = 6.0606
  it('$/lb → R/kg: $1/lb = R36.38/kg', () => close(perLbToRandPerKg(1, r), 36.38)); // 16.5 / 0.45359237 = 36.3763
  it('$/oz → R/100g', () => close(perOzToRandPer100g(1, r), 58.2)); // 1650 / 28.349523125 = 58.2020
  it('$/gal → R/L', () => close(perGalToRandPerL(3.5, r), 15.26)); // 57.75 / 3.785411784 = 15.2559
  it('$/fl oz → R/100ml', () => close(perFlOzToRandPer100ml(1, r), 55.79)); // 1650 / 29.5735295625 = 55.7931
});

describe('secondary lines', () => {
  const r = 16.5;
  it('$/lb shows $/kg and R/lb', () => {
    const s = getMode('lb-kg').secondary!(1, r);
    close(s[0]!.value, 2.2); // 1 / 0.45359237 = 2.2046
    expect(s[0]).toMatchObject({ currency: 'USD', unit: '/kg' });
    close(s[1]!.value, 16.5);
    expect(s[1]).toMatchObject({ currency: 'ZAR', unit: '/lb' });
  });
  it('$/oz shows R/kg', () => close(getMode('oz-100g').secondary!(1, r)[0]!.value, 582.02));
  it('$/gal shows $/L', () => close(getMode('gal-l').secondary!(3.5, r)[0]!.value, 0.92)); // 3.5/3.785 = 0.9246
  it('$/fl oz shows R/L', () => close(getMode('floz-100ml').secondary!(1, r)[0]!.value, 557.93));
});

describe('modes config', () => {
  it('has six modes with unique ids', () => {
    expect(MODES).toHaveLength(6);
    expect(new Set(MODES.map((m) => m.id)).size).toBe(6);
  });
  it('getMode falls back to the first mode for unknown ids', () => {
    expect(getMode('nope').id).toBe('usd-zar');
  });
});

describe('effectiveRate', () => {
  it('uses the API rate when there is no manual rate', () =>
    expect(effectiveRate(16.5, null, 0)).toBe(16.5));
  it('manual rate overrides the API rate', () => expect(effectiveRate(16.5, 18, 0)).toBe(18));
  it('adds the card fee on top', () => close(effectiveRate(16.5, null, 3)!, 16.995));
  it('returns null with no rate at all', () => expect(effectiveRate(null, null, 2)).toBeNull());
  it('ignores a negative fee', () => expect(effectiveRate(16.5, null, -5)).toBe(16.5));
});

describe('tax and safety', () => {
  it('withTax adds percent', () => close(withTax(10, 8), 10.8));
  it('safe() removes NaN, Infinity and negatives', () => {
    expect(safe(NaN)).toBe(0);
    expect(safe(Infinity)).toBe(0);
    expect(safe(-3)).toBe(0);
    expect(safe(2)).toBe(2);
  });
  it('runConversion applies tax to taxable modes only', () => {
    close(runConversion(getMode('usd-zar'), 10, 16.5, 8).value, 178.2);
    close(runConversion(getMode('zar-usd'), 165, 16.5, 8).value, 10);
  });
  it('runConversion returns zeros for zero input', () => {
    const res = runConversion(getMode('lb-kg'), 0, 16.5, 0);
    expect(res.value).toBe(0);
    expect(res.secondary.every((s) => s.value === 0)).toBe(true);
  });
});

describe('packConversion', () => {
  it('$4.99 for 12 oz → rand total and R/kg', () => {
    const res = packConversion(4.99, 12, 'oz', 16.5);
    close(res.totalZar, 82.34);
    close(res.perUnitZar, 242.02); // 82.335 / 0.340194 kg = 242.023
    expect(res.perUnitLabel).toBe('kg');
  });
  it('gallons → R/L', () => {
    const res = packConversion(3.5, 1, 'gal', 16.5);
    close(res.perUnitZar, 15.26);
    expect(res.perUnitLabel).toBe('L');
  });
  it('count → R per item', () => {
    const res = packConversion(6, 12, 'count', 16.5);
    close(res.perUnitZar, 8.25);
    expect(res.perUnitLabel).toBe('item');
  });
  it('zero size gives 0, not Infinity', () => {
    expect(packConversion(5, 0, 'lb', 16.5).perUnitZar).toBe(0);
  });
});
