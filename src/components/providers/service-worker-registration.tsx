'use client';

import { useEffect } from 'react';

/** Registers public/sw.js — see that file for exactly what it does and does not cache. */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const version = process.env.NEXT_PUBLIC_APP_VERSION ?? 'dev';
    navigator.serviceWorker
      .register(`/sw.js?v=${encodeURIComponent(version)}`)
      .catch(() => undefined);
  }, []);

  return null;
}
