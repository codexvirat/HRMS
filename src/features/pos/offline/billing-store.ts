/**
 * Browser-only IndexedDB store for the offline billing screen:
 * - `meta`:  the menu snapshot, this device's registration and its bill
 *            sequence counter;
 * - `bills`: every bill issued on this device (the local source of truth
 *            until synced, and afterwards for reprints), incl. a pending
 *            cancellation;
 * - `shifts`: day-end closes made on this device, until synced.
 *
 * The bill number is allocated and the bill saved in ONE IndexedDB
 * transaction, so a crash or double-click can never reuse a number or
 * lose a printed bill. Never import from server code — `indexedDB` only
 * exists in the browser.
 */
import type {
  BillSyncInput,
  KotSyncInput,
  RunningOrderSyncInput,
  ShiftCloseInput,
} from '../schemas/bill.schema';
import type { BillingSnapshot } from '../data/billing-snapshot';
import { allocateSequence, type CartLine, type StoredSequence } from '../data/billing-cart';
import type { SentMap } from '../data/kot';

const DB_NAME = 'hrms-billing';
const DB_VERSION = 4;
const META = 'meta';
const BILLS = 'bills';
const SHIFTS = 'shifts';
const DRAFTS = 'drafts';
const KOTS = 'kots';

export interface DeviceRegistration {
  id: string;
  code: string;
  name: string;
}

export type LocalBillStatus = 'PENDING' | 'SYNCED' | 'REJECTED';

export interface LocalCancel {
  reason: string;
  cancelledAt: string;
  status: LocalBillStatus;
  error?: string;
}

export interface LocalShift {
  clientId: string;
  payload: ShiftCloseInput;
  status: LocalBillStatus;
  error?: string;
}

export interface LocalBill {
  clientId: string;
  billNumber: string;
  billedAt: string;
  payload: BillSyncInput;
  status: LocalBillStatus;
  error?: string;
  orderId?: string;
  syncedAt?: string;
  cancel?: LocalCancel;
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
      if (!db.objectStoreNames.contains(SHIFTS)) {
        const shifts = db.createObjectStore(SHIFTS, { keyPath: 'clientId' });
        shifts.createIndex('status', 'status');
      }
      if (!db.objectStoreNames.contains(DRAFTS)) {
        db.createObjectStore(DRAFTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(KOTS)) {
        db.createObjectStore(KOTS, { keyPath: 'clientId' });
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
 * Allocates consecutive bill numbers and saves the bills built for them, in
 * one readwrite transaction over both stores (a split order gets numbers
 * with no gaps, or none at all if anything fails).
 */
export async function issueBills(
  fyLabel: string,
  builders: ((sequence: StoredSequence) => BillSyncInput)[],
): Promise<LocalBill[]> {
  const db = await openDb();
  const tx = db.transaction([META, BILLS], 'readwrite');
  const meta = tx.objectStore(META);
  const bills = tx.objectStore(BILLS);
  const [stored, server] = await Promise.all([
    promisify(meta.get('sequence')) as Promise<StoredSequence | undefined>,
    promisify(meta.get('serverSequence')) as Promise<StoredSequence | undefined>,
  ]);
  let sequence = stored ?? null;
  const issued: LocalBill[] = [];
  for (const build of builders) {
    sequence = allocateSequence(sequence, fyLabel, server ?? null);
    const payload = build(sequence);
    const bill: LocalBill = {
      clientId: payload.clientId,
      billNumber: payload.billNumber,
      billedAt: payload.billedAt,
      payload,
      status: 'PENDING',
    };
    bills.put(bill);
    issued.push(bill);
  }
  if (sequence) meta.put(sequence, 'sequence');
  await done(tx);
  return issued;
}

export async function issueBill(
  fyLabel: string,
  build: (sequence: StoredSequence) => BillSyncInput,
): Promise<LocalBill> {
  const [bill] = await issueBills(fyLabel, [build]);
  return bill;
}

/** Bills issued at or after `sinceIso` (all of them when null), oldest first. */
export async function billsSince(sinceIso: string | null): Promise<LocalBill[]> {
  const db = await openDb();
  const index = db.transaction(BILLS).objectStore(BILLS).index('billedAt');
  const range = sinceIso ? IDBKeyRange.lowerBound(sinceIso, true) : null;
  return (await promisify(index.getAll(range))) as LocalBill[];
}

/** Marks a bill cancelled on this device; synced to the server later. */
export async function cancelLocalBill(clientId: string, reason: string): Promise<LocalBill> {
  const db = await openDb();
  const tx = db.transaction(BILLS, 'readwrite');
  const store = tx.objectStore(BILLS);
  const bill = (await promisify(store.get(clientId))) as LocalBill | undefined;
  if (!bill) throw new Error('Bill not found on this counter.');
  if (bill.cancel) throw new Error('This bill is already cancelled.');
  const updated: LocalBill = {
    ...bill,
    cancel: { reason, cancelledAt: new Date().toISOString(), status: 'PENDING' },
  };
  store.put(updated);
  await done(tx);
  return updated;
}

export async function updateCancel(clientId: string, patch: Partial<LocalCancel>): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(BILLS, 'readwrite');
  const store = tx.objectStore(BILLS);
  const bill = (await promisify(store.get(clientId))) as LocalBill | undefined;
  if (bill?.cancel) store.put({ ...bill, cancel: { ...bill.cancel, ...patch } });
  await done(tx);
}

/** Bills whose cancellation still has to reach the server. */
export async function pendingCancels(): Promise<LocalBill[]> {
  const db = await openDb();
  const all = (await promisify(db.transaction(BILLS).objectStore(BILLS).getAll())) as LocalBill[];
  return all.filter((b) => b.cancel?.status === 'PENDING');
}

// --- Day-end closes --------------------------------------------------------

/** When this counter last closed its day (local close, or the server's if later). */
export async function getLastCloseAt(serverLastCloseAt?: string | null): Promise<string | null> {
  const local = await getMeta<string>('lastCloseAt');
  const candidates = [local, serverLastCloseAt].filter((v): v is string => Boolean(v));
  return candidates.sort().at(-1) ?? null;
}

export async function saveShiftClose(payload: ShiftCloseInput): Promise<LocalShift> {
  const db = await openDb();
  const tx = db.transaction([META, SHIFTS], 'readwrite');
  const shift: LocalShift = { clientId: payload.clientId, payload, status: 'PENDING' };
  tx.objectStore(SHIFTS).put(shift);
  tx.objectStore(META).put(payload.closedAt, 'lastCloseAt');
  await done(tx);
  return shift;
}

export async function pendingShifts(): Promise<LocalShift[]> {
  const db = await openDb();
  return (await promisify(
    db.transaction(SHIFTS).objectStore(SHIFTS).index('status').getAll('PENDING'),
  )) as LocalShift[];
}

export async function updateShift(clientId: string, patch: Partial<LocalShift>): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(SHIFTS, 'readwrite');
  const store = tx.objectStore(SHIFTS);
  const shift = (await promisify(store.get(clientId))) as LocalShift | undefined;
  if (shift) store.put({ ...shift, ...patch });
  await done(tx);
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

// --- Running orders (held tables / tokens) --------------------------------

/**
 * An order sent to the kitchen but not billed yet (a dine-in table, or a
 * takeaway token). `sent` records what each KOT already covered so later
 * KOTs print only the change. Shared with other counters through the
 * server: `dirty` = changed here and not pushed yet; a settled/discarded
 * order stays as a tombstone until the server has it, so a pull can't bring
 * it back.
 */
export interface RunningOrder {
  id: string;
  label: string;
  orderType: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  tableLabel: string;
  customerName: string;
  customerPhone: string;
  cart: CartLine[];
  sent: SentMap;
  /** Set when a pre-bill was printed for the guest; cleared if items change. */
  billPrintedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  status?: 'OPEN' | 'SETTLED' | 'DISCARDED';
  dirty?: boolean;
  deviceId?: string | null;
}

async function allRunning(): Promise<RunningOrder[]> {
  const db = await openDb();
  return (await promisify(db.transaction(DRAFTS).objectStore(DRAFTS).getAll())) as RunningOrder[];
}

/** Saves a change made on this counter (to be pushed to the server). */
export async function saveRunningOrder(order: RunningOrder): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(DRAFTS, 'readwrite');
  tx.objectStore(DRAFTS).put({ ...order, status: order.status ?? 'OPEN', dirty: true });
  await done(tx);
}

/** Open orders, for the floor view and the running chips. */
export async function listRunningOrders(): Promise<RunningOrder[]> {
  return (await allRunning())
    .filter((o) => (o.status ?? 'OPEN') === 'OPEN')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Settled or discarded here: kept as a tombstone until the server knows. */
export async function closeRunningOrder(id: string, status: 'SETTLED' | 'DISCARDED') {
  const db = await openDb();
  const tx = db.transaction(DRAFTS, 'readwrite');
  const store = tx.objectStore(DRAFTS);
  const current = (await promisify(store.get(id))) as RunningOrder | undefined;
  if (current) {
    store.put({ ...current, status, dirty: true, updatedAt: new Date().toISOString() });
  }
  await done(tx);
}

export function toRunningSync(order: RunningOrder): RunningOrderSyncInput {
  return {
    clientId: order.id,
    deviceId: order.deviceId ?? null,
    label: order.label,
    orderType: order.orderType,
    tableLabel: order.tableLabel || null,
    status: order.status ?? 'OPEN',
    clientUpdatedAt: order.updatedAt,
    data: {
      cart: order.cart as unknown as Record<string, unknown>[],
      sent: order.sent as unknown as Record<string, unknown>,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      billPrintedAt: order.billPrintedAt ?? null,
      createdAt: order.createdAt,
    },
  };
}

export async function dirtyRunningOrders(): Promise<RunningOrder[]> {
  return (await allRunning()).filter((o) => o.dirty);
}

/** After a successful push: clean, and drop tombstones the server now has. */
export async function markRunningPushed(pushed: RunningOrder[]): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(DRAFTS, 'readwrite');
  const store = tx.objectStore(DRAFTS);
  for (const sentCopy of pushed) {
    const current = (await promisify(store.get(sentCopy.id))) as RunningOrder | undefined;
    if (!current || current.updatedAt !== sentCopy.updatedAt) continue; // edited meanwhile
    if ((current.status ?? 'OPEN') !== 'OPEN') store.delete(current.id);
    else store.put({ ...current, dirty: false });
  }
  await done(tx);
}

export interface ServerRunningOrder {
  clientId: string;
  deviceId: string | null;
  label: string;
  orderType: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  tableLabel: string | null;
  clientUpdatedAt: string;
  data: {
    cart: CartLine[];
    sent: SentMap;
    customerName?: string;
    customerPhone?: string;
    billPrintedAt?: string | null;
    createdAt: string;
  };
}

/**
 * Brings in other counters' running orders. Local unpushed changes and
 * local tombstones win; a clean local order the server no longer has open
 * was settled/discarded elsewhere and is removed.
 */
export async function mergeServerRunningOrders(server: ServerRunningOrder[]): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(DRAFTS, 'readwrite');
  const store = tx.objectStore(DRAFTS);
  const local = (await promisify(store.getAll())) as RunningOrder[];
  const byId = new Map(local.map((o) => [o.id, o]));
  const serverIds = new Set(server.map((s) => s.clientId));
  for (const s of server) {
    const mine = byId.get(s.clientId);
    if (mine && (mine.dirty || (mine.status ?? 'OPEN') !== 'OPEN')) continue;
    store.put({
      id: s.clientId,
      label: s.label,
      orderType: s.orderType,
      tableLabel: s.tableLabel ?? '',
      customerName: s.data.customerName ?? '',
      customerPhone: s.data.customerPhone ?? '',
      cart: s.data.cart,
      sent: s.data.sent,
      billPrintedAt: s.data.billPrintedAt ?? null,
      createdAt: s.data.createdAt,
      updatedAt: s.clientUpdatedAt,
      status: 'OPEN',
      dirty: false,
      deviceId: s.deviceId,
    } satisfies RunningOrder);
  }
  for (const mine of local) {
    if (!mine.dirty && (mine.status ?? 'OPEN') === 'OPEN' && !serverIds.has(mine.id)) {
      store.delete(mine.id);
    }
  }
  await done(tx);
}

// --- KOT tickets queued for the kitchen display ------------------------------

export async function queueKots(kots: KotSyncInput[]): Promise<void> {
  if (kots.length === 0) return;
  const db = await openDb();
  const tx = db.transaction(KOTS, 'readwrite');
  for (const kot of kots) tx.objectStore(KOTS).put(kot);
  await done(tx);
}

export async function pendingKots(): Promise<KotSyncInput[]> {
  const db = await openDb();
  return (await promisify(db.transaction(KOTS).objectStore(KOTS).getAll())) as KotSyncInput[];
}

export async function removeKots(clientIds: string[]): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(KOTS, 'readwrite');
  for (const id of clientIds) tx.objectStore(KOTS).delete(id);
  await done(tx);
}

/** KOT numbers restart at 1 each day (in the org's time zone). */
export async function nextKotNumber(day: string): Promise<number> {
  const db = await openDb();
  const tx = db.transaction(META, 'readwrite');
  const meta = tx.objectStore(META);
  const stored = (await promisify(meta.get('kotSeq'))) as { day: string; seq: number } | undefined;
  const seq = stored?.day === day ? stored.seq + 1 : 1;
  meta.put({ day, seq }, 'kotSeq');
  await done(tx);
  return seq;
}

// --- Printing settings (per counter) ---------------------------------------

export interface PrintSettings {
  /** Local print bridge (tools/print-bridge); '' disables it. */
  bridgeUrl: string;
  /** Print KOTs for unsent items when a bill is saved. */
  autoKot: boolean;
  /** Print bills on the RECEIPT printer through the bridge, without a dialog. */
  silentReceipt: boolean;
}

export const DEFAULT_PRINT_SETTINGS: PrintSettings = {
  bridgeUrl: 'http://127.0.0.1:9123',
  autoKot: true,
  silentReceipt: true,
};

export async function getPrintSettings(): Promise<PrintSettings> {
  return { ...DEFAULT_PRINT_SETTINGS, ...((await getMeta<PrintSettings>('printSettings')) ?? {}) };
}

export const setPrintSettings = (settings: PrintSettings) => setMeta('printSettings', settings);
