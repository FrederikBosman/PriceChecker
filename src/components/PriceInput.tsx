import type { Ref } from 'react';
import { sanitizeNumberInput } from '../lib/format';

interface Props {
  id: string;
  label: string;
  /** Currency symbol shown inside the field. */
  prefix: string;
  value: string;
  onChange: (value: string) => void;
  inputRef?: Ref<HTMLInputElement>;
  placeholder?: string;
  className?: string;
}

/** Native decimal input (phone number pad) with a large clear button. */
export function PriceInput({
  id,
  label,
  prefix,
  value,
  onChange,
  inputRef,
  placeholder = '0.00',
  className = '',
}: Props) {
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="input-wrap">
        <span className="input-prefix" aria-hidden="true">
          {prefix}
        </span>
        <input
          id={id}
          ref={inputRef}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(sanitizeNumberInput(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
        {value !== '' && (
          <button
            type="button"
            className="clear-btn"
            aria-label={`Clear ${label}`}
            onClick={() => {
              onChange('');
              document.getElementById(id)?.focus();
            }}
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}
