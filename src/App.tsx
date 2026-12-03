import { useCallback, useEffect, useRef, useState } from 'react';
import { ModeTabs } from './components/ModeTabs';
import { PackHelper } from './components/PackHelper';
import { PriceInput } from './components/PriceInput';
import { RateBar } from './components/RateBar';
import { RateSheet } from './components/RateSheet';
import { RecentList } from './components/RecentList';
import { ResultTag } from './components/ResultTag';
import { TaxChips } from './components/TaxChips';
import { useExchangeRate } from './hooks/useExchangeRate';
import { usePersistentState } from './hooks/usePersistentState';
import {
  DEFAULT_MODE_ID,
  MODES,
  PACK_UNITS,
  effectiveRate,
  getMode,
  runConversion,
  type ModeId,
  type PackUnit,
} from './lib/convert';
import { currencySymbol, formatMoney, formatMoneyCompact, parseNumber } from './lib/format';
import { addToHistory, isHistory, isModeId, type HistoryEntry } from './lib/history';
import { isValidRate } from './lib/rates';
import { formatPercent, isTaxChoice, taxPercent, type TaxChoice } from './lib/tax';

/** How long the input must sit unchanged before it is saved to Recent. */
export const HISTORY_DEBOUNCE_MS = 2000;

const isString = (v: unknown): v is string => typeof v === 'string';
const isFee = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 100;
const isManualRate = (v: unknown): v is number | null => v === null || isValidRate(v);
const isPackUnit = (v: unknown): v is PackUnit => PACK_UNITS.some((u) => u.id === v);

export default function App() {
  const [modeId, setModeId] = usePersistentState<ModeId>('mode', DEFAULT_MODE_ID, isModeId);
  const [input, setInput] = usePersistentState('input', '', isString);
  const [taxChoice, setTaxChoice] = usePersistentState<TaxChoice>('tax', 'none', isTaxChoice);
  const [customTax, setCustomTax] = usePersistentState('customTax', '', isString);
  const [manualRate, setManualRate] = usePersistentState<number | null>(
    'manualRate',
    null,
    isManualRate,
  );
  const [cardFee, setCardFee] = usePersistentState('cardFee', 0, isFee);
  const [history, setHistory] = usePersistentState<HistoryEntry[]>('history', [], isHistory);
  const [packUnit, setPackUnit] = usePersistentState<PackUnit>('packUnit', 'oz', isPackUnit);
  const [sheetOpen, setSheetOpen] = useState(false);

  const rateState = useExchangeRate();
  const inputRef = useRef<HTMLInputElement>(null);

  const mode = getMode(modeId);
  const rate = effectiveRate(rateState.data?.rate, manualRate, cardFee);
  const price = parseNumber(input);
  const tax = mode.taxable ? taxPercent(taxChoice, parseNumber(customTax)) : 0;
  const result = runConversion(mode, price ?? 0, rate ?? 0, tax);
  const hasResult = price !== null && price > 0 && rate !== null;

  const resultText = formatMoney(result.value, mode.outputCurrency);
  const resultLabel =
    tax > 0 ? `${mode.outputLabel} · incl. ${formatPercent(tax)} tax` : mode.outputLabel;
  const secondary = result.secondary
    .map((s) => `${formatMoneyCompact(s.value, s.currency)}${s.unit}`)
    .join(' · ');

  // Focus the price field on open.
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const changeMode = (id: ModeId) => {
    setModeId(id);
    // Focus inside the tap handler so phones open the keyboard.
    inputRef.current?.focus();
  };

  // Save to Recent once the input has settled.
  useEffect(() => {
    if (!hasResult) return;
    const id = setTimeout(() => {
      setHistory((h) => addToHistory(h, { modeId, input, output: resultText, at: Date.now() }));
    }, HISTORY_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [hasResult, modeId, input, resultText, setHistory]);

  const closeSheet = useCallback(() => setSheetOpen(false), []);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Rand Price Checker</h1>
      </header>

      <RateBar
        rateState={rateState}
        effective={rate}
        manualRate={manualRate}
        cardFee={cardFee}
        onOpenSheet={() => setSheetOpen(true)}
      />

      <ModeTabs modes={MODES} activeId={modeId} onChange={changeMode} panelId="converter" />

      <main id="converter" className="converter" role="tabpanel" aria-labelledby={`tab-${modeId}`}>
        <ResultTag
          text={resultText}
          label={resultLabel}
          secondary={hasResult && secondary ? secondary : undefined}
          dim={!hasResult}
        />

        <PriceInput
          id="price"
          label={mode.inputLabel === currencySymbol(mode.inputCurrency) ? 'Price' : mode.inputLabel}
          prefix={currencySymbol(mode.inputCurrency)}
          value={input}
          onChange={setInput}
          inputRef={inputRef}
          className="field-main"
        />

        {mode.taxable && (
          <TaxChips
            choice={taxChoice}
            customTax={customTax}
            onChoiceChange={setTaxChoice}
            onCustomTaxChange={setCustomTax}
          />
        )}

        <PackHelper
          rate={rate}
          taxPercent={mode.taxable ? tax : 0}
          unit={packUnit}
          onUnitChange={setPackUnit}
        />

        <RecentList
          entries={history}
          onSelect={(e) => {
            setModeId(e.modeId);
            setInput(e.input);
            inputRef.current?.focus();
          }}
          onClear={() => setHistory([])}
        />
      </main>

      <footer className="app-footer">
        <p>
          Rates: ECB via Frankfurter, with fallbacks.{' '}
          <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
            Rates by ExchangeRate-API
          </a>
          .
        </p>
        <p>Prices are estimates. Your bank’s rate may differ.</p>
      </footer>

      {sheetOpen && (
        <RateSheet
          apiRate={rateState.data?.rate}
          manualRate={manualRate}
          cardFee={cardFee}
          onSave={(r, fee) => {
            setManualRate(r);
            setCardFee(fee);
          }}
          onClose={closeSheet}
        />
      )}
    </div>
  );
}
