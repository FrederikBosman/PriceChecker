import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatRate, parseNumber, sanitizeNumberInput } from '../lib/format';
import { MAX_VALID_RATE, MIN_VALID_RATE, isValidRate } from '../lib/rates';

export const MAX_CARD_FEE = 20;

interface Props {
  apiRate: number | undefined;
  manualRate: number | null;
  cardFee: number;
  onSave: (manualRate: number | null, cardFee: number) => void;
  onClose: () => void;
}

/** Bottom sheet for a manual rate and the card fee markup. */
export function RateSheet({ apiRate, manualRate, cardFee, onSave, onClose }: Props) {
  const [rateDraft, setRateDraft] = useState(manualRate != null ? String(manualRate) : '');
  const [feeDraft, setFeeDraft] = useState(cardFee > 0 ? String(cardFee) : '');
  const [error, setError] = useState<string | null>(null);
  const firstInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    firstInput.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [onClose]);

  const parseFee = (): number | null => {
    const fee = parseNumber(feeDraft) ?? 0;
    if (fee > MAX_CARD_FEE) {
      setError(`Card fee must be ${MAX_CARD_FEE}% or less.`);
      return null;
    }
    return fee;
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const fee = parseFee();
    if (fee === null) return;
    const rate = parseNumber(rateDraft);
    if (rate !== null && !isValidRate(rate)) {
      setError(`Enter a rate between ${MIN_VALID_RATE} and ${MAX_VALID_RATE}.`);
      return;
    }
    onSave(rate, fee);
    onClose();
  };

  const useLive = () => {
    const fee = parseFee();
    if (fee === null) return;
    onSave(null, fee);
    onClose();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rate-sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={submit} noValidate>
          <h2 id="rate-sheet-title">Exchange rate</h2>

          <div className="field">
            <label htmlFor="manual-rate" className="field-label">
              Your rate (rand per $1)
            </label>
            <div className="input-wrap">
              <span className="input-prefix" aria-hidden="true">
                R
              </span>
              <input
                id="manual-rate"
                ref={firstInput}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder={apiRate ? formatRate(apiRate) : '17.00'}
                value={rateDraft}
                onChange={(e) => {
                  setError(null);
                  setRateDraft(sanitizeNumberInput(e.target.value));
                }}
              />
            </div>
            <p className="hint">
              {apiRate
                ? `Live rate: R${formatRate(apiRate)}. Leave empty to use it.`
                : 'For example, your bank’s or card’s rate.'}
            </p>
          </div>

          <div className="field">
            <label htmlFor="card-fee" className="field-label">
              Card fee markup (%)
            </label>
            <div className="input-wrap">
              <input
                id="card-fee"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={feeDraft}
                onChange={(e) => {
                  setError(null);
                  setFeeDraft(sanitizeNumberInput(e.target.value));
                }}
              />
              <span className="input-suffix" aria-hidden="true">
                %
              </span>
            </div>
            <p className="hint">Foreign transaction fee, added on top of the rate.</p>
          </div>

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <div className="sheet-actions">
            <button type="button" className="btn" onClick={useLive} disabled={manualRate == null}>
              Use live rate
            </button>
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
