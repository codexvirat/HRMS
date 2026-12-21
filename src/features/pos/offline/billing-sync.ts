/**
 * Browser-side sync for the offline billing screen. Bills are always saved
 * locally first (billing-store.ts); this pushes PENDING ones to
 * /api/pos/billing/bills oldest first.
 *
 * Outcomes per bill:
 * - 2xx          → SYNCED (a re-sent bill returns 200 duplicate — fine)
 * - 401          → stop; the cashier must sign in again (bills stay PENDING)
 * - other 4xx    → REJECTED with the server's reason, kept for review
 *                  (never silently dropped — it was printed and paid)
 * - 5xx/network  → stop; retried on the next attempt
 */
import type { BillingSnapshot } from '../data/billing-snapshot';
import {
  getDevice,
  pendingBills,
  saveSnapshot,
  setDevice,
  updateBill,
  type DeviceRegistration,
} from './billing-store';

export interface SyncResult {
  synced: number;
  rejected: { billNumber: string; error: string }[];
  stoppedBecause?: 'OFFLINE' | 'SIGNED_OUT' | 'SERVER_ERROR';
}

let inFlight: Promise<SyncResult> | null = null;

/** Serialized: concurrent callers share one run. */
export function syncPendingBills(): Promise<SyncResult> {
  inFlight ??= run().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function run(): Promise<SyncResult> {
  const result: SyncResult = { synced: 0, rejected: [] };
  for (const bill of await pendingBills()) {
    let response: Response;
    try {
      response = await fetch('/api/pos/billing/bills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bill.payload),
        credentials: 'same-origin',
      });
    } catch {
      result.stoppedBecause = 'OFFLINE';
      break;
    }

    if (response.ok) {
      const body = await response.json().catch(() => null);
      await updateBill(bill.clientId, {
        status: 'SYNCED',
        orderId: body?.data?.orderId,
        syncedAt: new Date().toISOString(),
        error: undefined,
      });
      result.synced++;
    } else if (response.status === 401) {
      result.stoppedBecause = 'SIGNED_OUT';
      break;
    } else if (response.status >= 500) {
      result.stoppedBecause = 'SERVER_ERROR';
      break;
    } else {
      const body = await response.json().catch(() => null);
      const error = body?.error?.message ?? `Rejected (HTTP ${response.status})`;
      await updateBill(bill.clientId, { status: 'REJECTED', error });
      result.rejected.push({ billNumber: bill.billNumber, error });
    }
  }
  return result;
}

/** Downloads the menu snapshot (and this device's last synced sequence) into IndexedDB. */
export async function refreshSnapshot(): Promise<BillingSnapshot> {
  const device = await getDevice();
  const url = `/api/pos/billing/snapshot${device ? `?deviceId=${encodeURIComponent(device.id)}` : ''}`;
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  if (response.status === 401) throw new Error('Signed out — sign in again to refresh the menu.');
  if (!response.ok) throw new Error(`Could not load the menu (HTTP ${response.status}).`);
  const body = await response.json();
  const snapshot = body.data as BillingSnapshot;
  await saveSnapshot(snapshot);
  return snapshot;
}

/** Registers this browser as a billing counter (needs a connection once). */
export async function registerDevice(name: string): Promise<DeviceRegistration> {
  const response = await fetch('/api/pos/billing/devices', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
    credentials: 'same-origin',
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.error?.message ?? `Could not register (HTTP ${response.status}).`);
  }
  const device = body.data as DeviceRegistration;
  await setDevice(device);
  return device;
}
