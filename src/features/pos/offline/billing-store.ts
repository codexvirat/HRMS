/**
 * Browser-only IndexedDB store for the offline billing screen:
 * - `meta`:  the menu snapshot, this device's registration and its bill
 *            sequence counter;
 * - `bills`: every bill issued on this device (the local source of truth
 *            until synced, and afterwards for reprints).
 *
 * The bill number is allocated and the bill saved in ONE IndexedDB
 * transaction, so a crash or double-click can never reuse a number or
 * lose a printed bill. Never import from server code — `indexedDB` only
 * exists in the browser.
 */
import type { BillSyncInput } from '../schemas/bill.schema';
import type { BillingSnapshot } from '../data/billing-snapshot';
import { allocateSequence, type StoredSequence } from '../data/billing-cart';

const DB_NAME = 'hrms-billing';
const DB_VERSION = 1;
const META = 'meta';
const BILLS = 'bills';

export interface DeviceRegistration {
  id: string;
  code: string;
  name: string;
}

export type LocalBillStatus = 'PENDING' | 'SYNCED' | 'REJECTED';

export interface LocalBill {
  clientId: string;
  billNumber: string;
  billedAt: string;
  payload: BillSyncInput;
  status: LocalBillStatus;
  error?: string;
  orderId?: string;
  syncedAt?: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
      if (!db.objectStoreNames.contains(BILLS)) {
        const bills = db.createObjectStore(BILLS, { keyPath: 'clientId' });
        bills.createIndex('billedAt', 'billedAt');
        bills.createIndex('status', 'status');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });
  return dbPromise;
}

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
  });
}

async function getMeta<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  return promisify(db.transaction(META).objectStore(META).get(key)) as Promise<T | undefined>;
}

async function setMeta(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(META, 'readwrite');
  tx.objectStore(META).put(value, key);
  await done(tx);
}

export const getSnapshot = () => getMeta<BillingSnapshot>('snapshot');
export const getDevice = () => getMeta<DeviceRegistration>('device');
export const setDevice = (device: DeviceRegistration) => setMeta('device', device);

/** Stores a fresh snapshot and remembers the server's last sequence as a floor. */
export async function saveSnapshot(snapshot: BillingSnapshot): Promise<void> {
  await setMeta('snapshot', snapshot);
  if (snapshot.device) {
    await setMeta('serverSequence', {
      fyLabel: snapshot.device.fyLabel,
      seq: snapshot.device.lastSequence,
    } satisfies StoredSequence);
  }
}

/**
 * Allocates the next bill number and saves the bill built for it, in one
 * readwrite transaction over both stores.
 */
export async function issueBill(
  fyLabel: string,
  build: (sequence: StoredSequence) => BillSyncInput,
): Promise<LocalBill> {
  const db = await openDb();
  const tx = db.transaction([META, BILLS], 'readwrite');
  const meta = tx.objectStore(META);
  const [stored, server] = await Promise.all([
    promisify(meta.get('sequence')) as Promise<StoredSequence | undefined>,
    promisify(meta.get('serverSequence')) as Promise<StoredSequence | undefined>,
  ]);
  const sequence = allocateSequence(stored ?? null, fyLabel, server ?? null);
  const payload = build(sequence);
  const bill: LocalBill = {
    clientId: payload.clientId,
    billNumber: payload.billNumber,
    billedAt: payload.billedAt,
    payload,
    status: 'PENDING',
  };
  meta.put(sequence, 'sequence');
  tx.objectStore(BILLS).put(bill);
  await done(tx);
  return bill;
}

export async function listBills(limit = 50): Promise<LocalBill[]> {
  const db = await openDb();
  const index = db.transaction(BILLS).objectStore(BILLS).index('billedAt');
  return new Promise((resolve, reject) => {
    const out: LocalBill[] = [];
    const request = index.openCursor(null, 'prev');
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor || out.length >= limit) return resolve(out);
      out.push(cursor.value as LocalBill);
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  });
}

export async function pendingBills(): Promise<LocalBill[]> {
  const db = await openDb();
  const bills = (await promisify(
    db.transaction(BILLS).objectStore(BILLS).index('status').getAll('PENDING'),
  )) as LocalBill[];
  return bills.sort((a, b) => a.billedAt.localeCompare(b.billedAt));
}

export async function updateBill(clientId: string, patch: Partial<LocalBill>): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(BILLS, 'readwrite');
  const store = tx.objectStore(BILLS);
  const current = (await promisify(store.get(clientId))) as LocalBill | undefined;
  if (current) store.put({ ...current, ...patch });
  await done(tx);
}
