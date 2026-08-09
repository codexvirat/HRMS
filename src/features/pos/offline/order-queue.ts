// Client-only IndexedDB queue for POS orders created while offline. Scope
// is deliberately narrow: only "create a new order" is offline-capable —
// adding items/checkout/payment still require a live connection. This is
// the highest-value single offline action for floor staff ("wifi's down, I
// still need to open a table"), not a full offline-first rewrite of POS.
//
// Never import this from a server component/action — every function here
// touches `indexedDB`, which doesn't exist outside a browser.
import type { OrderInput } from '../schemas/order.schema';

const DB_NAME = 'hrms-pos-offline';
const DB_VERSION = 1;
const STORE_NAME = 'queued-orders';

export interface QueuedOrder {
  id: string;
  input: OrderInput;
  queuedAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function queueOfflineOrder(input: OrderInput): Promise<QueuedOrder> {
  const db = await openDb();
  const entry: QueuedOrder = { id: crypto.randomUUID(), input, queuedAt: Date.now() };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return entry;
}

export async function getQueuedOrders(): Promise<QueuedOrder[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result as QueuedOrder[]);
    request.onerror = () => reject(request.error);
  });
}

async function removeQueuedOrder(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface FlushResult {
  synced: number;
  rejected: { id: string; error: string }[];
}

/**
 * POSTs every queued order to /api/pos/orders in order. A definitive server
 * rejection (e.g. the table got taken before sync) removes that entry and
 * reports it — retrying it forever would never succeed. A network failure
 * stops the flush entirely, leaving the rest queued for the next attempt
 * (typically the next `online` event).
 */
export async function flushQueuedOrders(): Promise<FlushResult> {
  const queued = await getQueuedOrders();
  let synced = 0;
  const rejected: { id: string; error: string }[] = [];

  for (const entry of queued) {
    let response: Response;
    try {
      response = await fetch('/api/pos/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry.input),
      });
    } catch {
      break; // still offline — leave this and the rest queued
    }

    if (response.ok) {
      await removeQueuedOrder(entry.id);
      synced++;
    } else {
      const body = await response.json().catch(() => null);
      await removeQueuedOrder(entry.id);
      rejected.push({ id: entry.id, error: body?.error?.message ?? 'Order was rejected.' });
    }
  }

  return { synced, rejected };
}
