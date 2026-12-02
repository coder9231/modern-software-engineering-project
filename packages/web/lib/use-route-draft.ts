'use client';

import { useEffect, useState } from 'react';

// One draft per lazy-loaded route, for this browser tab. Effects never write on the server.
export function createRouteDraft<T extends Record<string, unknown>>(initial: T) {
  const draft = { ...initial };
  return function useDraft<K extends keyof T>(key: K) {
    const [value, setValue] = useState<T[K]>(() => draft[key]);
    useEffect(() => {
      draft[key] = value;
    }, [key, value]);
    return [value, setValue] as const;
  };
}
