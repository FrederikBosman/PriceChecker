import { onlineManager, useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { fetchWithFallback, isRateResult, type RateResult } from '../lib/rates';
import { readStorage, writeStorage } from './usePersistentState';

export const LAST_RATE_KEY = 'lastRate';
export const RATE_QUERY_KEY = ['exchange-rate', 'USD', 'ZAR'] as const;
export const RATE_STALE_TIME = 60 * 60 * 1000; // 1 hour
export const STALE_WARNING_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function readSavedRate(): RateResult | undefined {
  return readStorage<RateResult>(LAST_RATE_KEY, isRateResult);
}

async function fetchRate({ signal }: { signal: AbortSignal }): Promise<RateResult> {
  const result = await fetchWithFallback({ signal });
  writeStorage(LAST_RATE_KEY, result);
  return result;
}

function useIsOnline(): boolean {
  return useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
    () => true,
  );
}

export interface ExchangeRateState {
  /** The latest good rate (live or saved), if any. */
  data: RateResult | undefined;
  isFetching: boolean;
  /** No network, or every provider failed on the last attempt. */
  isOffline: boolean;
  refresh: () => void;
}

export function useExchangeRate(): ExchangeRateState {
  const online = useIsOnline();
  const query = useQuery({
    queryKey: RATE_QUERY_KEY,
    queryFn: fetchRate,
    staleTime: RATE_STALE_TIME,
    retry: 1,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    // Show the saved rate immediately (even offline) while a refresh runs.
    initialData: readSavedRate,
    initialDataUpdatedAt: () => readSavedRate()?.fetchedAt,
  });

  const data = query.data;
  return {
    data,
    isFetching: query.isFetching,
    isOffline: !online || query.isError,
    refresh: () => {
      void query.refetch();
    },
  };
}
