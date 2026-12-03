import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AllProvidersFailedError,
  PROVIDERS,
  fetchWithFallback,
  isRateResult,
  isValidRate,
  type RateProvider,
} from './rates';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const [frankfurter, erApi, currencyApi] = PROVIDERS as [RateProvider, RateProvider, RateProvider];

function mockFetch(handlers: Record<string, () => Promise<Response>>) {
  return vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    const handler = handlers[url];
    if (!handler) return Promise.reject(new TypeError('Failed to fetch'));
    return handler();
  }) as unknown as typeof fetch;
}

const now = () => 1_700_000_000_000;

afterEach(() => {
  vi.useRealTimers();
});

describe('provider parsers match the live response shapes', () => {
  it('frankfurter: rates.ZAR', () =>
    expect(frankfurter.parse({ amount: 1, base: 'USD', rates: { ZAR: 17.3 } })).toBe(17.3));
  it('er-api: rates.ZAR', () =>
    expect(erApi.parse({ result: 'success', rates: { USD: 1, ZAR: 17.4 } })).toBe(17.4));
  it('currency-api: usd.zar', () =>
    expect(currencyApi.parse({ date: 'x', usd: { zar: 17.5 } })).toBe(17.5));
  it('missing field parses to NaN', () => expect(frankfurter.parse({})).toBeNaN());
});

describe('fetchWithFallback', () => {
  it('uses provider 1 when it succeeds', async () => {
    const fetchFn = mockFetch({
      [frankfurter.url]: async () => jsonResponse({ rates: { ZAR: 16.52 } }),
    });
    const res = await fetchWithFallback({ fetchFn, now });
    expect(res).toEqual({
      rate: 16.52,
      providerId: 'frankfurter',
      providerLabel: 'ECB',
      fetchedAt: now(),
    });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('falls back to provider 2 when provider 1 fails', async () => {
    const fetchFn = mockFetch({
      [frankfurter.url]: async () => jsonResponse({ message: 'down' }, 503),
      [erApi.url]: async () => jsonResponse({ rates: { ZAR: 17.1 } }),
    });
    const res = await fetchWithFallback({ fetchFn, now });
    expect(res.providerId).toBe('er-api');
    expect(res.rate).toBe(17.1);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('throws a typed error when every provider fails', async () => {
    const fetchFn = mockFetch({
      [frankfurter.url]: async () => jsonResponse({}, 500),
      [erApi.url]: async () => {
        throw new TypeError('Failed to fetch');
      },
      [currencyApi.url]: async () => new Response('not json', { status: 200 }),
    });
    const err = await fetchWithFallback({ fetchFn, now }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AllProvidersFailedError);
    const failures = (err as AllProvidersFailedError).failures;
    expect(failures.map((f) => [f.providerId, f.reason])).toEqual([
      ['frankfurter', 'http'],
      ['er-api', 'network'],
      ['currency-api', 'parse'],
    ]);
  });

  it('rejects an out-of-range rate and falls through', async () => {
    const fetchFn = mockFetch({
      [frankfurter.url]: async () => jsonResponse({ rates: { ZAR: 1650 } }),
      [erApi.url]: async () => jsonResponse({ rates: { ZAR: 2 } }),
      [currencyApi.url]: async () => jsonResponse({ usd: { zar: 17.2 } }),
    });
    const res = await fetchWithFallback({ fetchFn, now });
    expect(res.providerId).toBe('currency-api');
    expect(res.rate).toBe(17.2);
  });

  it('times out a slow provider after 5 s and moves on', async () => {
    vi.useFakeTimers();
    const fetchFn = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === frankfurter.url) {
        return new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          );
        });
      }
      return Promise.resolve(jsonResponse({ rates: { ZAR: 17.0 } }));
    }) as unknown as typeof fetch;

    const promise = fetchWithFallback({ fetchFn, now });
    await vi.advanceTimersByTimeAsync(4999);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    const res = await promise;
    expect(res.providerId).toBe('er-api');
  });

  it('reports timeout as the failure reason', async () => {
    vi.useFakeTimers();
    const hang = (_: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_res, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('Aborted', 'AbortError')),
        );
      });
    const fetchFn = vi.fn(hang) as unknown as typeof fetch;
    const promise = fetchWithFallback({ fetchFn, now, providers: [frankfurter] }).catch(
      (e: unknown) => e,
    );
    await vi.advanceTimersByTimeAsync(5000);
    const err = (await promise) as AllProvidersFailedError;
    expect(err.failures[0]!.reason).toBe('timeout');
  });
});

describe('validation helpers', () => {
  it('isValidRate', () => {
    expect(isValidRate(16.5)).toBe(true);
    expect(isValidRate(5)).toBe(true);
    expect(isValidRate(50)).toBe(true);
    expect(isValidRate(4.99)).toBe(false);
    expect(isValidRate(50.01)).toBe(false);
    expect(isValidRate(NaN)).toBe(false);
    expect(isValidRate('16.5')).toBe(false);
  });
  it('isRateResult', () => {
    expect(isRateResult({ rate: 16.5, providerId: 'a', providerLabel: 'A', fetchedAt: 1 })).toBe(
      true,
    );
    expect(isRateResult({ rate: 999, providerId: 'a', providerLabel: 'A', fetchedAt: 1 })).toBe(
      false,
    );
    expect(isRateResult(null)).toBe(false);
  });
});
