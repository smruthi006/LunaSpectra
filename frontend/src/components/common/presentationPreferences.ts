import { useState } from 'react';

export function useSessionPreference(key: string, fallback = false) {
  const [value, setValue] = useState(() => {
    try {
      return sessionStorage.getItem(key) === null
        ? fallback
        : sessionStorage.getItem(key) === 'true';
    } catch {
      return fallback;
    }
  });
  const update = (next: boolean) => {
    setValue(next);
    try {
      sessionStorage.setItem(key, String(next));
    } catch {
      /* Storage is optional. */
    }
  };
  return [value, update] as const;
}
