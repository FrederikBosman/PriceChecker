import { useState } from 'react';
import { PACK_UNITS, packConversion, withTax, type PackUnit } from '../lib/convert';
import { formatMoney, parseNumber, sanitizeNumberInput } from '../lib/format';
import { formatPercent } from '../lib/tax';
import { PriceInput } from './PriceInput';

interface Props {
  rate: number | null;
  taxPercent: number;
  unit: PackUnit;
  onUnitChange: (unit: PackUnit) => void;
}

const PER_LABEL = { kg: 'per kg', L: 'per litre', item: 'per item' } as const;

/** "$4.99 for 12 oz" → rand total and rand per kg / litre / item. */
export function PackHelper({ rate, taxPercent, unit, onUnitChange }: Props) {
  const [price, setPrice] = useState('');
  const [size, setSize] = useState('');

  const p = parseNumber(price);
  const s = parseNumber(size);
  const ready = rate != null && p != null && s != null && s > 0;
  const result = ready ? packConversion(withTax(p, taxPercent), s, unit, rate) : null;
  const taxNote = taxPercent > 0 ? ` · incl. ${formatPercent(taxPercent)} tax` : '';

  return (
    <details className="panel">
      <summary>Price for a pack</summary>
      <div className="panel-body">
        <PriceInput
          id="pack-price"
          label="Pack price"
          prefix="$"
          value={price}
          onChange={setPrice}
        />
        <div className="field">
          <label htmlFor="pack-size" className="field-label">
            Pack size
          </label>
          <div className="input-wrap">
            <input
              id="pack-size"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="12"
              value={size}
              onChange={(e) => setSize(sanitizeNumberInput(e.target.value))}
            />
          </div>
          <div className="chips" role="group" aria-label="Pack size unit">
            {PACK_UNITS.map((u) => (
              <button
                key={u.id}
                type="button"
                className="pill pill-small"
                aria-pressed={unit === u.id}
                onClick={() => onUnitChange(u.id)}
              >
                {u.label}
              </button>
            ))}
          </div>
        </div>
        <div className="pack-result" aria-live="polite" data-testid="pack-result">
          {result ? (
            <>
              <p>
                <strong>{formatMoney(result.totalZar, 'ZAR')}</strong> total{taxNote}
              </p>
              <p>
                <strong>{formatMoney(result.perUnitZar, 'ZAR')}</strong>{' '}
                {PER_LABEL[result.perUnitLabel]}
              </p>
            </>
          ) : (
            <p className="hint">
              {rate == null ? 'Needs an exchange rate.' : 'Enter the pack price and size.'}
            </p>
          )}
        </div>
      </div>
    </details>
  );
}
