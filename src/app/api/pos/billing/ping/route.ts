import { NextResponse } from 'next/server';

/**
 * Reachability probe for the billing screen. `navigator.onLine` only knows
 * whether a network interface is up (Wi-Fi connected without internet still
 * reports "online"), so the screen decides online/offline by whether this
 * tiny request reaches the server. No auth, no database.
 */
export function GET() {
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
