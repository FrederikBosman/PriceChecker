import { sanitizeNumberInput } from '../lib/format';
import { TAX_CHOICES, type TaxChoice } from '../lib/tax';

interface Props {
  choice: TaxChoice;
  customTax: string;
  onChoiceChange: (choice: TaxChoice) => void;
  onCustomTaxChange: (value: string) => void;
}

const LABELS: Record<TaxChoice, string> = {
  none: 'None',
  '6': '6%',
  '7': '7%',
  '8': '8%',
  '9': '9%',
  custom: 'Custom',
};

export function TaxChips({ choice, customTax, onChoiceChange, onCustomTaxChange }: Props) {
  return (
    <fieldset className="tax">
      <legend className="field-label">Sales tax</legend>
      <div className="chips">
        {TAX_CHOICES.map((c) => (
          <button
            key={c}
            type="button"
            className="pill pill-small"
            aria-pressed={choice === c}
            onClick={() => onChoiceChange(c)}
          >
            {LABELS[c]}
          </button>
        ))}
      </div>
      {choice === 'custom' && (
        <div className="input-wrap input-wrap-small">
          <label htmlFor="custom-tax" className="visually-hidden">
            Custom sales tax percent
          </label>
          <input
            id="custom-tax"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="8.25"
            value={customTax}
            onChange={(e) => onCustomTaxChange(sanitizeNumberInput(e.target.value))}
          />
          <span className="input-suffix" aria-hidden="true">
            %
          </span>
        </div>
      )}
    </fieldset>
  );
}
