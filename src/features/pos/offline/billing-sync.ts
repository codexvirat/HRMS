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
  dirtyRunningOrders,
  getDevice,
  markRunningPushed,
  mergeServerRunningOrders,
  pendingBills,
  pendingKots,
  removeKots,
  toRunningSync,
  type ServerRunningOrder,
  pendingCancels,
  pendingShifts,
  saveSnapshot,
  setDevice,
  updateBill,
  updateCancel,
  updateShift,
  type DeviceRegistration,
} from './billing-store';

export interface SyncResult {
  synced: number;
  rejected: { billNumber: string; error: string }[];
  stoppedBecause?: 'OFFLINE' | 'SIGNED_OUT' | 'SERVER_ERROR';
}

type Outcome = 'OK' | 'REJECTED' | 'STOP';

async function post(
  url: string,
  body: unknown,
  result: SyncResult,
): Promise<{ outcome: Outcome; data?: { orderId?: string }; error?: string }> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    result.stoppedBecause = 'OFFLINE';
    return { outcome: 'STOP' };
  }
  const json = await response.json().catch(() => null);
  if (response.ok) return { outcome: 'OK', data: json?.data };
  if (response.status === 401) {
    result.stoppedBecause = 'SIGNED_OUT';
    return { outcome: 'STOP' };
  }
  if (response.status >= 500) {
    result.stoppedBecause = 'SERVER_ERROR';
    return { outcome: 'STOP' };
  }
  return {
    outcome: 'REJECTED',
    error: json?.error?.message ?? `Rejected (HTTP ${response.status})`,
  };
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

  // 1. Bills, oldest first.
  for (const bill of await pendingBills()) {
    const r = await post('/api/pos/billing/bills', bill.payload, result);
    if (r.outcome === 'STOP') return result;
    if (r.outcome === 'OK') {
      await updateBill(bill.clientId, {
        status: 'SYNCED',
        orderId: r.data?.orderId,
        syncedAt: new Date().toISOString(),
        error: undefined,
      });
      result.synced++;
    } else {
      await updateBill(bill.clientId, { status: 'REJECTED', error: r.error });
      result.rejected.push({ billNumber: bill.billNumber, error: r.error ?? 'Rejected' });
    }
  }

  // 2. Cancellations — only once the bill itself is on the server.
  for (const bill of await pendingCancels()) {
    if (bill.status === 'PENDING') continue;
    if (bill.status === 'REJECTED') {
      // The server never recorded this bill, so there is nothing to reverse.
      await updateCancel(bill.clientId, {
        status: 'SYNCED',
        error: 'Bill was never recorded on the server.',
      });
      continue;
    }
    const r = await post(
      `/api/pos/billing/bills/${encodeURIComponent(bill.clientId)}/cancel`,
      { reason: bill.cancel!.reason, cancelledAt: bill.cancel!.cancelledAt },
      result,
    );
    if (r.outcome === 'STOP') return result;
    await updateCancel(
      bill.clientId,
      r.outcome === 'OK'
        ? { status: 'SYNCED', error: undefined }
        : { status: 'REJECTED', error: r.error },
    );
    if (r.outcome === 'REJECTED') {
      result.rejected.push({
        billNumber: `${bill.billNumber} (cancel)`,
        error: r.error ?? 'Rejected',
      });
    }
  }

  // 3. KOT tickets for the kitchen display.
  const kots = await pendingKots();
  if (kots.length > 0) {
    const r = await post('/api/pos/billing/kots', { kots: kots.slice(0, 100) }, result);
    if (r.outcome === 'STOP') return result;
    // Accepted, or rejected as malformed: either way don't resend forever.
    await removeKots(kots.slice(0, 100).map((k) => k.clientId));
  }

  // 4. Running orders: push this counter's changes, then take everyone else's.
  const dirty = await dirtyRunningOrders();
  if (dirty.length > 0) {
    const r = await post(
      '/api/pos/billing/running',
      { orders: dirty.slice(0, 100).map(toRunningSync) },
      result,
    );
    if (r.outcome === 'STOP') return result;
    if (r.outcome === 'OK') await markRunningPushed(dirty.slice(0, 100));
  }
  if (!(await pullRunningOrders(result))) return result;

  // 5. Day-end closes.
  for (const shift of await pendingShifts()) {
    const r = await post('/api/pos/billing/shifts', shift.payload, result);
    if (r.outcome === 'STOP') return result;
    await updateShift(
      shift.clientId,
      r.outcome === 'OK'
        ? { status: 'SYNCED', error: undefined }
        : { status: 'REJECTED', error: r.error },
    );
    if (r.outcome === 'REJECTED') {
      result.rejected.push({ billNumber: 'Day-end close', error: r.error ?? 'Rejected' });
    }
  }
  return result;
}

/** Fetches every counter's open running orders and merges them in. */
async function pullRunningOrders(result: SyncResult): Promise<boolean> {
  try {
    const res = await fetch('/api/pos/billing/running', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (res.status === 401) {
      result.stoppedBecause = 'SIGNED_OUT';
      return false;
    }
    if (!res.ok) return true;
    const body = await res.json();
    await mergeServerRunningOrders((body.data ?? []) as ServerRunningOrder[]);
    return true;
  } catch {
    result.stoppedBecause = 'OFFLINE';
    return false;
  }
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
