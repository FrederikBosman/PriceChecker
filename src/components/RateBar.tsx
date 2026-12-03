import { useEffect, useState } from 'react';
import { formatAge, formatRate, formatShortDate } from '../lib/format';
import { STALE_WARNING_MS, type ExchangeRateState } from '../hooks/useExchangeRate';
import { formatPercent } from '../lib/tax';

interface Props {
  rateState: ExchangeRateState;
  /** Rate in use after manual override and card fee, or null if none. */
  effective: number | null;
  manualRate: number | null;
  cardFee: number;
  onOpenSheet: () => void;
}

/** Re-render every minute so "2 h ago" stays true. */
function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function RateBar({ rateState, effective, manualRate, cardFee, onOpenSheet }: Props) {
  const now = useNow();
  const { data, isFetching, isOffline, refresh } = rateState;
  const isVeryStale = data !== undefined && now - data.fetchedAt > STALE_WARNING_MS;
  const isManual = manualRate != null;

  let status: string | null = null;
  let warn = false;
  if (isManual) {
    status = null;
  } else if (data && isOffline) {
    status = `offline — last updated ${formatShortDate(data.fetchedAt)}`;
    warn = isVeryStale;
  } else if (data) {
    status = `updated ${formatAge(data.fetchedAt, now)} · ${data.providerLabel}`;
    warn = isVeryStale;
  }

  const refreshButton = (
    <button
      type="button"
      className={`icon-btn refresh-btn${isFetching ? ' is-spinning' : ''}`}
      onClick={refresh}
      disabled={isFetching}
      aria-label={isFetching ? 'Refreshing rate' : 'Refresh rate'}
    >
      <span aria-hidden="true">↻</span>
    </button>
  );

  if (effective == null) {
    return (
      <section className="rate-bar is-empty" aria-label="Exchange rate" data-testid="rate-bar">
        <p className="rate-empty">
          {isFetching
            ? 'Getting the live exchange rate…'
            : 'No exchange rate yet. Connect to the internet, or enter a rate yourself.'}
        </p>
        <div className="rate-actions">
          <button type="button" className="btn btn-small" onClick={onOpenSheet}>
            Enter rate
          </button>
          {refreshButton}
        </div>
      </section>
    );
  }

  return (
    <section className="rate-bar" aria-label="Exchange rate" data-testid="rate-bar">
      <button
        type="button"
        className="rate-main"
        onClick={onOpenSheet}
        aria-label={`Exchange rate: 1 dollar equals ${formatRate(effective)} rand. Change rate`}
      >
        <span className="rate-value">$1 = R{formatRate(effective)}</span>
        {isManual && <span className="badge badge-manual">manual</span>}
        {cardFee > 0 && <span className="badge">+{formatPercent(cardFee)} fee</span>}
        {status && (
          <span className={`rate-status${warn ? ' is-warn' : ''}`} data-testid="rate-status">
            {status}
          </span>
        )}
      </button>
      {!isManual && refreshButton}
    </section>
  );
}
