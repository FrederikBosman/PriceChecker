/** US sales tax choices. Pure, no React. */

export const TAX_PRESETS = [6, 7, 8, 9] as const;

export type TaxChoice = 'none' | '6' | '7' | '8' | '9' | 'custom';

export const TAX_CHOICES: TaxChoice[] = ['none', '6', '7', '8', '9', 'custom'];

export function isTaxChoice(v: unknown): v is TaxChoice {
  return typeof v === 'string' && (TAX_CHOICES as string[]).includes(v);
}

/** Max tax percent accepted in the custom field. */
export const MAX_TAX_PERCENT = 30;

/** Resolves the chosen tax to a percent. `customPercent` is used only for 'custom'. */
export function taxPercent(choice: TaxChoice, customPercent: number | null): number {
  if (choice === 'none') return 0;
  if (choice === 'custom') {
    if (customPercent == null || !Number.isFinite(customPercent) || customPercent <= 0) return 0;
    return Math.min(customPercent, MAX_TAX_PERCENT);
  }
  return Number(choice);
}

/** "8%", "8.25%" */
export function formatPercent(p: number): string {
  return `${Number(p.toFixed(3))}%`;
}
