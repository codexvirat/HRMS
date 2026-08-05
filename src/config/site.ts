export const siteConfig = {
  name: 'HRMS',
  description: 'Enterprise SaaS platform for Hotels & Restaurants',
  url: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
} as const;
