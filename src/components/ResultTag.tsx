import { useEffect, useRef, useState } from 'react';

interface Props {
  /** Formatted main value, e.g. "R 1 234.56". */
  text: string;
  /** What the value is, e.g. "R per kg · incl. 8% tax". */
  label: string;
  /** Formatted secondary line, if any. */
  secondary?: string;
  /** Dim the tag (empty input / no rate). */
  dim: boolean;
}

/** The big yellow price tag. Tap to copy. */
export function ResultTag({ text, label, secondary, dim }: Props) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    if (dim) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard not available (e.g. insecure context): nothing to do.
    }
  };

  return (
    <div className="result">
      <button
        type="button"
        className={`price-tag${dim ? ' is-dim' : ''}`}
        onClick={copy}
        aria-label={`${text}, ${label}. Tap to copy`}
      >
        <span className="price-tag-value" data-testid="result-value">
          {text}
        </span>
        <span className="price-tag-label" data-testid="result-label">
          {label}
        </span>
      </button>
      {secondary && (
        <p className="result-secondary" data-testid="result-secondary">
          {secondary}
        </p>
      )}
      <div className="toast-slot" role="status" aria-live="polite">
        {copied && <span className="toast">Copied</span>}
      </div>
    </div>
  );
}
