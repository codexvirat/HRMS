'use client';

import { useEffect } from 'react';

/** Registers public/sw.js — see that file for exactly what it does and does not cache. */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }, []);

  return null;
}
