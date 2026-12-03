import { getMode } from '../lib/convert';
import { currencySymbol, formatTime } from '../lib/format';
import type { HistoryEntry } from '../lib/history';

interface Props {
  entries: HistoryEntry[];
  onSelect: (entry: HistoryEntry) => void;
  onClear: () => void;
}

export function RecentList({ entries, onSelect, onClear }: Props) {
  return (
    <details className="panel">
      <summary>
        Recent <span className="count">({entries.length})</span>
      </summary>
      <div className="panel-body">
        {entries.length === 0 ? (
          <p className="hint">Your conversions will show up here.</p>
        ) : (
          <>
            <ul className="recent-list">
              {entries.map((e) => {
                const mode = getMode(e.modeId);
                return (
                  <li key={`${e.modeId}-${e.input}-${e.at}`}>
                    <button type="button" className="recent-item" onClick={() => onSelect(e)}>
                      <span className="recent-input">
                        {currencySymbol(mode.inputCurrency)}
                        {e.input}
                        <span className="recent-mode"> {mode.tabLabel}</span>
                      </span>
                      <span className="recent-output">{e.output}</span>
                      <span className="recent-time">{formatTime(e.at)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <button type="button" className="btn btn-small" onClick={onClear}>
              Clear history
            </button>
          </>
        )}
      </div>
    </details>
  );
}
