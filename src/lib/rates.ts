/**
 * Pure exchange-rate fetching: providers, validation and fallback.
 * No React or DOM code in here (only the standard fetch / AbortController APIs).
 *
 * To change a provider, edit its entry in PROVIDERS. Each one must be free,
 * keyless and CORS-enabled, because the whole app is public static files.
 */

export interface RateProvider {
  id: string;
  /** Short label shown in the rate bar, e.g. "ECB". */
  label: string;
  url: string;
  /** Pull the rand-per-USD rate out of the JSON body. May throw or return junk; it is validated. */
  parse: (json: unknown) => number;
}

export interface RateResult {
  rate: number;
  providerId: string;
  providerLabel: string;
  /** Epoch ms when we fetched it. */
  fetchedAt: number;
}

export const MIN_VALID_RATE = 5;
export const MAX_VALID_RATE = 50;
export const PROVIDER_TIMEOUT_MS = 5000;

/** Hosts the service worker should cache with NetworkFirst. Keep in sync with PROVIDERS. */
export const RATE_API_HOSTS = ['api.frankfurter.dev', 'open.er-api.com', 'cdn.jsdelivr.net'];

function get(obj: unknown, ...path: string[]): unknown {
  let cur: unknown = obj;
  for (const key of path) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

export const PROVIDERS: RateProvider[] = [
  {
    id: 'frankfurter',
    label: 'ECB',
    url: 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=ZAR',
    parse: (json) => Number(get(json, 'rates', 'ZAR')),
  },
  {
    id: 'er-api',
    label: 'ExchangeRate-API',
    url: 'https://open.er-api.com/v6/latest/USD',
    parse: (json) => Number(get(json, 'rates', 'ZAR')),
  },
  {
    id: 'currency-api',
    label: 'currency-api',
    url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
    parse: (json) => Number(get(json, 'usd', 'zar')),
  },
];

export function isValidRate(rate: unknown): rate is number {
  return (
    typeof rate === 'number' &&
    Number.isFinite(rate) &&
    rate >= MIN_VALID_RATE &&
    rate <= MAX_VALID_RATE
  );
}

export interface ProviderFailure {
  providerId: string;
  reason: 'timeout' | 'network' | 'http' | 'parse' | 'invalid-rate';
  message: string;
}

/** Thrown when every provider failed. */
export class AllProvidersFailedError extends Error {
  readonly failures: ProviderFailure[];
  constructor(failures: ProviderFailure[]) {
    super(
      `All rate providers failed: ${failures.map((f) => `${f.providerId} (${f.reason})`).join(', ')}`,
    );
    this.name = 'AllProvidersFailedError';
    this.failures = failures;
  }
}

export interface FetchOptions {
  providers?: RateProvider[];
  timeoutMs?: number;
  fetchFn?: typeof fetch;
  now?: () => number;
  /** Outer cancellation, e.g. from TanStack Query. */
  signal?: AbortSignal;
}

class ProviderError extends Error {
  readonly reason: ProviderFailure['reason'];
  constructor(reason: ProviderFailure['reason'], message: string) {
    super(message);
    this.reason = reason;
  }
}

async function fetchOne(
  provider: RateProvider,
  fetchFn: typeof fetch,
  timeoutMs: number,
  outer?: AbortSignal,
): Promise<number> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onOuterAbort = () => controller.abort();
  outer?.addEventListener('abort', onOuterAbort);

  try {
    let res: Response;
    try {
      res = await fetchFn(provider.url, { signal: controller.signal });
    } catch (err) {
      if (timedOut) throw new ProviderError('timeout', `Timed out after ${timeoutMs} ms`);
      throw new ProviderError('network', err instanceof Error ? err.message : String(err));
    }
    if (!res.ok) throw new ProviderError('http', `HTTP ${res.status}`);

    let json: unknown;
    try {
      json = await res.json();
    } catch (err) {
      if (timedOut) throw new ProviderError('timeout', `Timed out after ${timeoutMs} ms`);
      throw new ProviderError('parse', err instanceof Error ? err.message : String(err));
    }

    let rate: number;
    try {
      rate = provider.parse(json);
    } catch (err) {
      throw new ProviderError('parse', err instanceof Error ? err.message : String(err));
    }
    if (!isValidRate(rate)) throw new ProviderError('invalid-rate', `Rejected rate ${rate}`);
    return rate;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onOuterAbort);
  }
}

/**
 * Tries each provider in order and returns the first valid rate.
 * Throws AllProvidersFailedError if none works.
 */
export async function fetchWithFallback(options: FetchOptions = {}): Promise<RateResult> {
  const {
    providers = PROVIDERS,
    timeoutMs = PROVIDER_TIMEOUT_MS,
    fetchFn = (...args) => fetch(...args),
    now = Date.now,
    signal,
  } = options;

  const failures: ProviderFailure[] = [];
  for (const provider of providers) {
    if (signal?.aborted) break;
    try {
      const rate = await fetchOne(provider, fetchFn, timeoutMs, signal);
      return { rate, providerId: provider.id, providerLabel: provider.label, fetchedAt: now() };
    } catch (err) {
      failures.push({
        providerId: provider.id,
        reason: err instanceof ProviderError ? err.reason : 'network',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
  throw new AllProvidersFailedError(failures);
}

/** Checks a stored value looks like a RateResult (for localStorage reads). */
export function isRateResult(value: unknown): value is RateResult {
  if (value === null || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    isValidRate(v.rate) &&
    typeof v.providerId === 'string' &&
    typeof v.providerLabel === 'string' &&
    typeof v.fetchedAt === 'number' &&
    Number.isFinite(v.fetchedAt)
  );
}
