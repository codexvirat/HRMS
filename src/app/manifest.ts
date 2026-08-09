import type { MetadataRoute } from 'next';

import { siteConfig } from '@/config/site';

// Next.js's manifest.ts convention — served automatically at
// /manifest.webmanifest, linked from every page's <head> without a manual
// <link rel="manifest"> tag. icon.svg (public/) is used with sizes:"any";
// modern Chrome/Android accept an SVG icon for installability. iOS Safari's
// "Add to Home Screen" wants a PNG apple-touch-icon specifically, which
// isn't included here — no image-generation tooling in this environment to
// produce one honestly; add a real PNG export later for full iOS support.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: siteConfig.name,
    description: siteConfig.description,
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#111827',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
  };
}
