import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';

export const STORAGE_PREFIX = 'rpc:';

/** Reads a JSON value from localStorage; never throws (private mode, quota, bad JSON). */
export function readStorage<T>(key: string, validate?: (v: unknown) => v is T): T | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    if (raw === null) return undefined;
    const parsed: unknown = JSON.parse(raw);
    if (validate && !validate(parsed)) return undefined;
    return parsed as T;
  } catch {
    return undefined;
  }
}

/** Writes a JSON value to localStorage; never throws. */
export function writeStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage unavailable: the app keeps working without persistence.
  }
}

/**
 * useState that is saved to localStorage under `rpc:<key>`.
 * Pass `validate` to discard stored values with the wrong shape.
 */
export function usePersistentState<T>(
  key: string,
  defaultValue: T,
  validate?: (v: unknown) => v is T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const stored = readStorage<T>(key, validate);
    return stored === undefined ? defaultValue : stored;
  });

  useEffect(() => {
    writeStorage(key, value);
  }, [key, value]);

  return [value, setValue];
}
