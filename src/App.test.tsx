import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { PROVIDERS } from './lib/rates';

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

/** Every provider answers with the given rate (Frankfurter shape is enough: provider 1 wins). */
function mockRate(rate: number) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === PROVIDERS[0]!.url) return jsonResponse({ rates: { ZAR: rate } });
      throw new TypeError('Failed to fetch');
    }),
  );
}

function mockAllProvidersDown() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }),
  );
}

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  );
  return { user };
}

const resultValue = () => screen.getByTestId('result-value');
const resultLabel = () => screen.getByTestId('result-label');
const priceInput = () => screen.getByRole('textbox', { name: /^(Price|\$ per .+)$/ });

async function waitForRate(text: RegExp) {
  await screen.findByText(text);
}

beforeEach(() => {
  vi.unstubAllGlobals();
});

afterEach(() => {
  onlineManager.setOnline(true);
});

describe('App', () => {
  it('shows R 0.00 dimmed for empty input, then updates as you type', async () => {
    mockRate(16.5);
    const { user } = renderApp();
    await waitForRate(/\$1 = R16\.50/);

    expect(resultValue()).toHaveTextContent('R 0.00');
    expect(resultValue().closest('button')).toHaveClass('is-dim');

    await user.type(priceInput(), '10');
    expect(resultValue()).toHaveTextContent('R 165.00');
    expect(resultValue().closest('button')).not.toHaveClass('is-dim');

    await user.clear(priceInput());
    await user.type(priceInput(), '4,99');
    expect(resultValue()).toHaveTextContent('R 82.34');
  });

  it('focuses the price input on open', async () => {
    mockRate(16.5);
    renderApp();
    expect(priceInput()).toHaveFocus();
  });

  it('switching modes changes the labels and value', async () => {
    mockRate(16.5);
    const { user } = renderApp();
    await waitForRate(/\$1 = R16\.50/);
    await user.type(priceInput(), '1');
    expect(resultValue()).toHaveTextContent('R 16.50');
    expect(resultLabel()).toHaveTextContent(/^R$/);

    await user.click(screen.getByRole('tab', { name: '$/lb → R/kg' }));
    expect(screen.getByRole('tab', { name: '$/lb → R/kg' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByLabelText('$ per lb')).toHaveFocus();
    expect(resultLabel()).toHaveTextContent('R per kg');
    expect(resultValue()).toHaveTextContent('R 36.38');
    expect(screen.getByTestId('result-secondary')).toHaveTextContent('$2.20/kg · R16.50/lb');

    await user.click(screen.getByRole('tab', { name: 'R → $' }));
    expect(resultLabel()).toHaveTextContent(/^\$$/);
    expect(resultValue()).toHaveTextContent('$ 0.06');
    // Sales tax does not apply to rand prices.
    expect(screen.queryByRole('group', { name: 'Sales tax' })).not.toBeInTheDocument();
  });

  it('remembers the last mode across reloads', async () => {
    mockRate(16.5);
    const { user } = renderApp();
    await user.click(screen.getByRole('tab', { name: '$/gal → R/L' }));
    expect(localStorage.getItem('rpc:mode')).toBe('"gal-l"');
  });

  it('a manual rate overrides the API rate', async () => {
    mockRate(16.5);
    const { user } = renderApp();
    await waitForRate(/\$1 = R16\.50/);
    await user.type(priceInput(), '10');
    expect(resultValue()).toHaveTextContent('R 165.00');

    await user.click(screen.getByRole('button', { name: /exchange rate: 1 dollar/i }));
    const sheet = screen.getByRole('dialog', { name: 'Exchange rate' });
    await user.type(within(sheet).getByLabelText(/your rate/i), '20');
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(resultValue()).toHaveTextContent('R 200.00');
    expect(screen.getByText('manual')).toBeInTheDocument();
    expect(localStorage.getItem('rpc:manualRate')).toBe('20');

    // Back to the live rate.
    await user.click(screen.getByRole('button', { name: /exchange rate: 1 dollar/i }));
    await user.click(screen.getByRole('button', { name: 'Use live rate' }));
    expect(resultValue()).toHaveTextContent('R 165.00');
    expect(screen.queryByText('manual')).not.toBeInTheDocument();
  });

  it('applies the card fee on top of the rate', async () => {
    mockRate(16.5);
    const { user } = renderApp();
    await waitForRate(/\$1 = R16\.50/);
    await user.type(priceInput(), '100');

    await user.click(screen.getByRole('button', { name: /exchange rate: 1 dollar/i }));
    await user.type(screen.getByLabelText(/card fee/i), '2');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(resultValue()).toHaveTextContent('R 1 683.00'); // 100 × 16.5 × 1.02
    expect(screen.getByText('+2% fee')).toBeInTheDocument();
  });

  it('tax chips change the result and label', async () => {
    mockRate(16.5);
    const { user } = renderApp();
    await waitForRate(/\$1 = R16\.50/);
    await user.type(priceInput(), '10');

    await user.click(screen.getByRole('button', { name: '8%' }));
    expect(screen.getByRole('button', { name: '8%' })).toHaveAttribute('aria-pressed', 'true');
    expect(resultValue()).toHaveTextContent('R 178.20');
    expect(resultLabel()).toHaveTextContent('incl. 8% tax');

    await user.click(screen.getByRole('button', { name: 'Custom' }));
    await user.type(screen.getByLabelText(/custom sales tax/i), '10');
    expect(resultValue()).toHaveTextContent('R 181.50');
    expect(resultLabel()).toHaveTextContent('incl. 10% tax');

    await user.click(screen.getByRole('button', { name: 'None' }));
    expect(resultValue()).toHaveTextContent('R 165.00');
    expect(resultLabel()).not.toHaveTextContent('tax');
  });

  it('shows the saved rate labelled offline when the query errors', async () => {
    const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
    localStorage.setItem(
      'rpc:lastRate',
      JSON.stringify({
        rate: 17,
        providerId: 'frankfurter',
        providerLabel: 'ECB',
        fetchedAt: twoHoursAgo,
      }),
    );
    mockAllProvidersDown();
    const { user } = renderApp();

    // The saved rate shows immediately…
    expect(screen.getByText(/\$1 = R17\.00/)).toBeInTheDocument();
    // …and is marked offline once every provider has failed.
    expect(await screen.findByText(/offline — last updated/)).toBeInTheDocument();

    await user.type(priceInput(), '2');
    expect(resultValue()).toHaveTextContent('R 34.00');
  });

  it('shows the saved rate labelled offline when opened with no network', async () => {
    localStorage.setItem(
      'rpc:lastRate',
      JSON.stringify({
        rate: 17,
        providerId: 'frankfurter',
        providerLabel: 'ECB',
        fetchedAt: Date.now(),
      }),
    );
    onlineManager.setOnline(false);
    mockAllProvidersDown();
    const { user } = renderApp();

    expect(screen.getByTestId('rate-status')).toHaveTextContent(
      /^offline — last updated \d+ \w{3}$/,
    );
    expect(fetch).not.toHaveBeenCalled();
    await user.type(priceInput(), '2');
    expect(resultValue()).toHaveTextContent('R 34.00');
  });

  it('asks for a manual rate on first run with no network (no hard-coded rate)', async () => {
    mockAllProvidersDown();
    const { user } = renderApp();
    expect(await screen.findByText(/No exchange rate yet/)).toBeInTheDocument();

    await user.type(priceInput(), '10');
    expect(resultValue()).toHaveTextContent('R 0.00');
    expect(resultValue().closest('button')).toHaveClass('is-dim');
  });

  it('saves settled conversions to Recent and restores them on tap', async () => {
    mockRate(16.5);
    const { user } = renderApp();
    await waitForRate(/\$1 = R16\.50/);
    await user.type(priceInput(), '3');
    await waitFor(() => expect(localStorage.getItem('rpc:history')).toContain('R 49.50'), {
      timeout: 3000,
    });

    await user.clear(priceInput());
    await user.click(screen.getByText(/^Recent/));
    await user.click(screen.getByRole('button', { name: /R 49\.50/ }));
    expect(priceInput()).toHaveValue('3');

    await user.click(screen.getByRole('button', { name: 'Clear history' }));
    expect(screen.getByText(/conversions will show up here/)).toBeInTheDocument();
  });
});
