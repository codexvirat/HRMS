'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  LayoutGrid,
  Minus,
  Moon,
  Plus,
  Printer,
  ReceiptText,
  RefreshCw,
  Scissors,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

import {
  addLine,
  buildBillPayload,
  buildLine,
  cartTotals,
  financialYearLabel,
  needsOptions,
  searchItems,
  setQuantity,
  type BillDraft,
  type CartLine,
} from '../data/billing-cart';
import type { BillingSnapshot, SnapshotItem } from '../data/billing-snapshot';
import type { BillDiscount } from '../data/bill-math';
import {
  getDevice,
  getSnapshot,
  billsSince,
  cancelLocalBill,
  deleteRunningOrder,
  getPrintSettings,
  listRunningOrders,
  nextKotNumber,
  saveRunningOrder,
  setPrintSettings,
  DEFAULT_PRINT_SETTINGS,
  type PrintSettings,
  type RunningOrder,
  getLastCloseAt,
  issueBill,
  issueBills,
  saveShiftClose,
  listBills,
  type DeviceRegistration,
  type LocalBill,
} from '../offline/billing-store';
import { refreshSnapshot, registerDevice, syncPendingBills } from '../offline/billing-sync';
import {
  normalizePayments,
  remainingToPay,
  validatePayments,
  type PaymentRow,
  type ShiftBill,
  type ShiftSummary,
} from '../data/billing-split';
import {
  buildBillReceiptBytes,
  buildKotBytes,
  buildKots,
  markAllSent,
  type Kot,
  type KotHeader,
  type KotStation,
  type SentMap,
} from '../data/kot';
import { zonedToday } from '../data/zoned-day';
import { bridgeHealth, bridgePrint } from '../offline/print-bridge-client';
import { BillReceipt, KotSlip, PrintArea, ShiftReceipt } from './bill-receipt';
import { BillingPrintSettingsDialog } from './billing-print-settings-dialog';
import { BillingTableView } from './billing-table-view';
import { BillingCancelDialog } from './billing-cancel-dialog';
import { BillingDayEndDialog } from './billing-day-end-dialog';
import { BillingSplitDialog, type SplitResult } from './billing-split-dialog';
import { BillingItemOptionsDialog } from './billing-item-options-dialog';

type PaymentMethod = BillDraft['paymentMethod'];
type OrderType = BillDraft['type'];

const SYNC_INTERVAL_MS = 60_000;

// Each category gets a colour, shown as a dot in the sidebar and a stripe on its item tiles.
const CATEGORY_BORDERS = [
  'border-l-rose-500',
  'border-l-amber-500',
  'border-l-emerald-500',
  'border-l-sky-500',
  'border-l-violet-500',
  'border-l-orange-500',
  'border-l-teal-500',
  'border-l-fuchsia-500',
];
const CATEGORY_DOTS = [
  'bg-rose-500',
  'bg-amber-500',
  'bg-emerald-500',
  'bg-sky-500',
  'bg-violet-500',
  'bg-orange-500',
  'bg-teal-500',
  'bg-fuchsia-500',
];

type KotJob = { kot: Kot; header: KotHeader };

type PrintJob =
  | { type: 'bills'; bills: LocalBill[]; kots?: KotJob[] }
  | {
      type: 'shift';
      deviceLabel: string;
      openedAt: string;
      closedAt: string;
      summary: ShiftSummary;
      note: string | null;
    };

function toShiftBill(bill: LocalBill): ShiftBill {
  return {
    billNumber: bill.billNumber,
    billedAt: bill.billedAt,
    total: bill.payload.totals.total,
    taxAmount: bill.payload.totals.taxAmount,
    discountAmount: bill.payload.totals.discountAmount,
    payments: bill.payload.payments,
    cancelled: Boolean(bill.cancel),
  };
}

const PROBE_INTERVAL_MS = 15_000;
const PROBE_TIMEOUT_MS = 4_000;

/**
 * Online = the server is actually reachable (see /api/pos/billing/ping),
 * not just "a network interface is up". Re-checked on browser online/offline
 * events and every 15s.
 */
function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    let cancelled = false;
    async function probe() {
      if (!navigator.onLine) {
        if (!cancelled) setOnline(false);
        return;
      }
      try {
        const response = await fetch('/api/pos/billing/ping', {
          cache: 'no-store',
          signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
        });
        if (!cancelled) setOnline(response.ok);
      } catch {
        if (!cancelled) setOnline(false);
      }
    }
    void probe();
    const off = () => setOnline(false);
    const on = () => void probe();
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    const timer = setInterval(() => void probe(), PROBE_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      clearInterval(timer);
    };
  }, []);
  return online;
}

/**
 * Counter billing screen. Works fully offline once the menu has been loaded
 * on this device: bills are numbered from this counter's own series, saved
 * to IndexedDB, printed, and synced whenever a connection is available.
 */
export function BillingScreen() {
  const online = useOnline();
  const [loading, setLoading] = useState(true);
  const [device, setDeviceState] = useState<DeviceRegistration | null>(null);
  const [snapshot, setSnapshot] = useState<BillingSnapshot | null>(null);
  const [bills, setBills] = useState<LocalBill[]>([]);
  const [deviceName, setDeviceName] = useState('Counter 1');
  const [busy, setBusy] = useState(false);

  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [optionsItem, setOptionsItem] = useState<SnapshotItem | null>(null);
  const [orderType, setOrderType] = useState<OrderType>('TAKEAWAY');
  const [tableLabel, setTableLabel] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [discountType, setDiscountType] = useState<'AMOUNT' | 'PERCENT'>('AMOUNT');
  const [discountValue, setDiscountValue] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('CASH');
  const [tendered, setTendered] = useState('');
  const [splitPay, setSplitPay] = useState(false);
  const [payRows, setPayRows] = useState<{ method: PaymentRow['method']; amount: string }[]>([]);
  const [showSplit, setShowSplit] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<LocalBill | null>(null);
  const [dayEnd, setDayEnd] = useState<{ bills: ShiftBill[]; openedAt: string } | null>(null);
  const [lastCloseAt, setLastCloseAt] = useState<string | null>(null);
  const [printing, setPrinting] = useState<PrintJob | null>(null);
  const [printSettings, setPrintSettingsState] = useState<PrintSettings>(DEFAULT_PRINT_SETTINGS);
  const [showPrintSettings, setShowPrintSettings] = useState(false);
  const [runningOrders, setRunningOrders] = useState<RunningOrder[]>([]);
  const [activeOrder, setActiveOrder] = useState<RunningOrder | null>(null);
  const [sent, setSent] = useState<SentMap>({});
  const [view, setView] = useState<'tables' | 'order'>('order');
  const openedTablesOnce = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const money = useMemo(() => {
    const fmt = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: snapshot?.organization.currency ?? 'INR',
      minimumFractionDigits: 2,
    });
    return (value: number) => fmt.format(value);
  }, [snapshot?.organization.currency]);
  /** Menu-tile price: no paise for whole amounts (₹260, ₹49.50). */
  const tilePrice = useMemo(() => {
    const fmt = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: snapshot?.organization.currency ?? 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
    return (value: number) => fmt.format(value);
  }, [snapshot?.organization.currency]);

  const reloadBills = useCallback(async () => setBills(await listBills(30)), []);
  const reloadRunning = useCallback(async () => setRunningOrders(await listRunningOrders()), []);

  useEffect(() => {
    void getPrintSettings().then(setPrintSettingsState);
    void reloadRunning();
  }, [reloadRunning]);

  useEffect(() => {
    void getLastCloseAt(snapshot?.device?.lastCloseAt).then(setLastCloseAt);
    if (!openedTablesOnce.current && (snapshot?.tables?.length ?? 0) > 0) {
      openedTablesOnce.current = true;
      setView('tables');
    }
  }, [snapshot]);

  const sync = useCallback(
    async (quiet = true) => {
      const result = await syncPendingBills();
      await reloadBills();
      for (const r of result.rejected) {
        toast.error(`Bill ${r.billNumber} was rejected: ${r.error}`);
      }
      if (result.stoppedBecause === 'SIGNED_OUT') {
        toast.error('Signed out — sign in again to sync bills. Billing still works.');
      } else if (!quiet && result.synced > 0) {
        toast.success(`Synced ${result.synced} bill${result.synced === 1 ? '' : 's'}.`);
      } else if (!quiet && result.stoppedBecause) {
        toast.message('Could not reach the server — bills stay saved on this device.');
      }
    },
    [reloadBills],
  );

  // Initial load: everything comes from IndexedDB so it works offline.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [d, s] = await Promise.all([getDevice(), getSnapshot()]);
      if (cancelled) return;
      setDeviceState(d ?? null);
      setSnapshot(s ?? null);
      await reloadBills();
      setLoading(false);
      if (d) {
        refreshSnapshot()
          .then((fresh) => !cancelled && setSnapshot(fresh))
          .catch(() => undefined);
        void sync();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadBills, sync]);

  useEffect(() => {
    if (online && device) void sync();
  }, [online, device, sync]);

  useEffect(() => {
    if (!device) return;
    if (!online) return;
    const timer = setInterval(() => void sync(), SYNC_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [device, online, sync]);

  // Print after the receipt for the chosen bill has rendered.
  useEffect(() => {
    if (!printing) return;
    const frame = requestAnimationFrame(() => {
      window.print();
      setPrinting(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [printing]);

  const discount: BillDiscount | null = useMemo(() => {
    const value = Number(discountValue);
    return discountValue && value > 0 ? { type: discountType, value } : null;
  }, [discountType, discountValue]);
  const totals = useMemo(() => cartTotals(cart, discount), [cart, discount]);

  const visibleItems = useMemo(() => {
    if (!snapshot) return [];
    const pool = categoryId
      ? snapshot.items.filter((i) => i.categoryId === categoryId)
      : snapshot.items;
    return query ? searchItems(pool, query, 24) : pool;
  }, [snapshot, categoryId, query]);

  function addItem(item: SnapshotItem) {
    if (needsOptions(item)) {
      setOptionsItem(item);
      return;
    }
    setCart((c) => addLine(c, buildLine(item, null, [])));
    setQuery('');
    searchRef.current?.focus();
  }

  function resetBill() {
    setCart([]);
    setDiscountValue('');
    setTendered('');
    setTableLabel('');
    setCustomerPhone('');
    setCustomerName('');
    setPayment('CASH');
    setSplitPay(false);
    setPayRows([]);
    setActiveOrder(null);
    setSent({});
    searchRef.current?.focus();
  }

  // --- KOT + printing ------------------------------------------------------

  function resolveStation(menuItemId: string): KotStation | null {
    const stationId = snapshot?.items.find((i) => i.id === menuItemId)?.stationId;
    return snapshot?.stations?.find((s) => s.id === stationId) ?? null;
  }

  async function kotJobs(kots: Kot[], billNumber?: string): Promise<KotJob[]> {
    if (kots.length === 0 || !snapshot || !device) return [];
    const tz = snapshot.organization.timeZone;
    const kotNumber = await nextKotNumber(zonedToday(tz));
    const at = new Date();
    return kots.map((kot) => ({
      kot,
      header: {
        kotNumber,
        orderType,
        tableLabel: orderType === 'DINE_IN' ? tableLabel || null : null,
        counter: device.code,
        at,
        timeZone: tz,
        billNumber: billNumber ?? null,
      },
    }));
  }

  /**
   * Sends KOTs to their station printers and bills to the receipt printer
   * through the local print bridge; anything without a printer, or that
   * fails, prints through the browser dialog instead.
   */
  async function dispatchPrints(kots: KotJob[], billsToPrint: LocalBill[]) {
    if (!snapshot || (kots.length === 0 && billsToPrint.length === 0)) return;
    const url = printSettings.bridgeUrl;
    const receiptPrinter = printSettings.silentReceipt ? snapshot.receiptPrinter : null;
    const wantsBridge =
      Boolean(url) &&
      (kots.some((k) => k.kot.station.printer) || (billsToPrint.length > 0 && receiptPrinter));
    const bridgeUp = wantsBridge ? (await bridgeHealth(url)).ok : false;

    const fallbackKots: KotJob[] = [];
    const fallbackBills: LocalBill[] = [];
    const sentTo: string[] = [];
    for (const job of kots) {
      const printer = job.kot.station.printer;
      if (bridgeUp && printer) {
        const r = await bridgePrint(url, printer, buildKotBytes(job.kot, job.header));
        if (r.ok) {
          sentTo.push(job.kot.station.name);
          continue;
        }
        toast.error(`${job.kot.station.name} printer: ${r.error}`);
      }
      fallbackKots.push(job);
    }
    for (const bill of billsToPrint) {
      if (bridgeUp && receiptPrinter) {
        const r = await bridgePrint(
          url,
          receiptPrinter,
          buildBillReceiptBytes(bill.payload, snapshot.organization, bill.cancel?.reason),
        );
        if (r.ok) continue;
        toast.error(`Receipt printer: ${r.error}`);
      }
      fallbackBills.push(bill);
    }
    if (sentTo.length > 0) toast.success(`KOT sent to ${sentTo.join(', ')}`);
    if (wantsBridge && !bridgeUp) {
      toast.message('Print bridge not running — printing from the browser instead.');
    }
    if (fallbackKots.length > 0 || fallbackBills.length > 0) {
      setPrinting({ type: 'bills', bills: fallbackBills, kots: fallbackKots });
    }
  }

  /** KOT / Hold: send new items to the kitchen and park the order (table / token). */
  async function sendKotAndHold() {
    if (!snapshot || cart.length === 0 || busy) return;
    setBusy(true);
    try {
      const kots = buildKots(cart, sent, resolveStation);
      if (kots.length === 0) toast.message('Nothing new to send to the kitchen.');
      else await dispatchPrints(await kotJobs(kots), []);
      const now = new Date().toISOString();
      const label =
        activeOrder?.label ??
        (orderType === 'DINE_IN' && tableLabel
          ? `Table ${tableLabel}`
          : `Token ${runningOrders.length + 1}`);
      await saveRunningOrder({
        id: activeOrder?.id ?? crypto.randomUUID(),
        label,
        orderType,
        tableLabel,
        customerName,
        customerPhone,
        cart,
        sent: markAllSent(cart),
        createdAt: activeOrder?.createdAt ?? now,
        updatedAt: now,
      });
      toast.success(`${label} on hold.`);
      resetBill();
      await reloadRunning();
      afterOrderDone();
    } finally {
      setBusy(false);
    }
  }

  /** Loads a held order onto the screen (no "current bill" check — callers ensure it's safe). */
  function loadOrder(order: RunningOrder) {
    setActiveOrder(order);
    setCart(order.cart);
    setSent(order.sent);
    setOrderType(order.orderType);
    setTableLabel(order.tableLabel);
    setCustomerName(order.customerName);
    setCustomerPhone(order.customerPhone);
    setDiscountValue('');
    setTendered('');
    setSplitPay(false);
    setPayRows([]);
    setPayment('CASH');
    setQuery('');
  }

  const hasTableView = (snapshot?.tables?.length ?? 0) > 0;

  /** Unsaved changes on screen: items not yet held/sent, or a new bill in progress. */
  function hasUnsavedWork() {
    if (cart.length === 0) return false;
    if (!activeOrder) return true;
    return buildKots(cart, sent, () => null).length > 0;
  }

  function backToTables() {
    if (view === 'tables') return;
    if (
      hasUnsavedWork() &&
      !window.confirm('Leave this order? Items not sent with KOT / Hold will be lost.')
    ) {
      return;
    }
    resetBill();
    setView('tables');
  }

  function openTable(tableName: string) {
    resetBill();
    setOrderType('DINE_IN');
    setTableLabel(tableName);
    setView('order');
  }

  function openRunningOrder(order: RunningOrder) {
    loadOrder(order);
    setView('order');
  }

  function newOrder(type: 'TAKEAWAY' | 'DELIVERY') {
    resetBill();
    setOrderType(type);
    setView('order');
  }

  /** After a hold or a bill: restaurants with tables go back to the floor view. */
  function afterOrderDone() {
    if (hasTableView) setView('tables');
  }

  function resumeOrder(order: RunningOrder) {
    if (cart.length > 0 && activeOrder?.id !== order.id) {
      toast.error('Hold (KOT) or clear the current bill first.');
      return;
    }
    loadOrder(order);
    searchRef.current?.focus();
  }

  /** Drops a held order; items already sent get a CANCEL KOT. */
  async function discardOrder() {
    if (!activeOrder) return;
    if (!window.confirm(`Discard ${activeOrder.label}? Items already sent will get a CANCEL KOT.`))
      return;
    const kots = buildKots([], activeOrder.sent, resolveStation);
    await dispatchPrints(await kotJobs(kots), []);
    await deleteRunningOrder(activeOrder.id);
    resetBill();
    await reloadRunning();
    afterOrderDone();
  }

  async function saveSplit(result: SplitResult) {
    if (!device || !snapshot || busy) return;
    setBusy(true);
    try {
      const billedAt = new Date();
      const fyLabel = financialYearLabel(billedAt, snapshot.organization.timeZone);
      const issued = await issueBills(
        fyLabel,
        result.carts.map(
          (splitCartLines, i) => (sequence) =>
            buildBillPayload({
              clientId: crypto.randomUUID(),
              device,
              sequence,
              billedAt,
              cart: splitCartLines,
              draft: {
                type: orderType,
                tableLabel,
                customerName,
                customerPhone,
                discount: result.discounts[i],
                paymentMethod: result.methods[i],
              },
            }).payload,
        ),
      );
      toast.success(`Saved ${issued.length} bills: ${issued.map((b) => b.billNumber).join(', ')}`);
      const kots = printSettings.autoKot ? buildKots(cart, sent, resolveStation) : [];
      const jobs = await kotJobs(kots);
      if (activeOrder) await deleteRunningOrder(activeOrder.id);
      setShowSplit(false);
      resetBill();
      await Promise.all([reloadBills(), reloadRunning()]);
      afterOrderDone();
      await dispatchPrints(jobs, issued);
      if (online) void sync();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the bills.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmCancel(reason: string) {
    if (!cancelTarget) return;
    try {
      await cancelLocalBill(cancelTarget.clientId, reason);
      toast.success(`Bill ${cancelTarget.billNumber} cancelled.`);
      setCancelTarget(null);
      await reloadBills();
      if (online) void sync();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not cancel the bill.');
    }
  }

  async function openDayEnd() {
    const since = await getLastCloseAt(snapshot?.device?.lastCloseAt);
    const shiftBills = await billsSince(since);
    const openedAt =
      since ?? shiftBills.map((b) => b.billedAt).sort()[0] ?? new Date().toISOString();
    setDayEnd({ bills: shiftBills.map(toShiftBill), openedAt });
  }

  async function confirmDayEnd(summary: ShiftSummary, note: string) {
    if (!device || !dayEnd) return;
    const closedAt = new Date().toISOString();
    try {
      await saveShiftClose({
        clientId: crypto.randomUUID(),
        deviceId: device.id,
        openedAt: dayEnd.openedAt,
        closedAt,
        openingCash: summary.openingCash,
        countedCash: summary.countedCash ?? 0,
        expectedCash: summary.expectedCash,
        variance: summary.variance ?? 0,
        billCount: summary.billCount,
        cancelledCount: summary.cancelledCount,
        grossSales: summary.grossSales,
        discountTotal: summary.discountTotal,
        taxTotal: summary.taxTotal,
        paymentsByMethod: summary.paymentsByMethod,
        firstBillNumber: summary.firstBillNumber,
        lastBillNumber: summary.lastBillNumber,
        note: note || null,
      });
      setLastCloseAt(closedAt);
      setDayEnd(null);
      toast.success('Day closed.');
      setPrinting({
        type: 'shift',
        deviceLabel: `${device.code} · ${device.name}`,
        openedAt: dayEnd.openedAt,
        closedAt,
        summary,
        note: note || null,
      });
      if (online) void sync();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not close the day.');
    }
  }

  async function saveBill(print: boolean) {
    if (!device || !snapshot || cart.length === 0 || busy) return;
    if (totals.total <= 0) {
      toast.error('Bill total must be more than zero.');
      return;
    }
    const splitRows = splitPay
      ? payRows.map((r) => ({ method: r.method, amount: Number(r.amount) || 0 }))
      : null;
    if (splitRows) {
      const problem = validatePayments(splitRows, totals.total);
      if (problem) {
        toast.error(problem);
        return;
      }
    }
    setBusy(true);
    try {
      const billedAt = new Date();
      const fyLabel = financialYearLabel(billedAt, snapshot.organization.timeZone);
      const bill = await issueBill(
        fyLabel,
        (sequence) =>
          buildBillPayload({
            clientId: crypto.randomUUID(),
            device,
            sequence,
            billedAt,
            cart,
            draft: {
              type: orderType,
              tableLabel,
              customerName,
              customerPhone,
              discount,
              paymentMethod: payment,
              payments: splitRows ? normalizePayments(splitRows) : undefined,
            },
          }).payload,
      );
      toast.success(`Bill ${bill.billNumber} saved · ${money(bill.payload.totals.total)}`);
      const kots = printSettings.autoKot ? buildKots(cart, sent, resolveStation) : [];
      const jobs = await kotJobs(kots, bill.billNumber);
      if (activeOrder) await deleteRunningOrder(activeOrder.id);
      resetBill();
      await Promise.all([reloadBills(), reloadRunning()]);
      afterOrderDone();
      await dispatchPrints(jobs, print ? [bill] : []);
      if (online) void sync();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the bill.');
    } finally {
      setBusy(false);
    }
  }

  // Keyboard: "/" focuses search, F9 or Ctrl+Enter saves & prints.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'F8') {
        e.preventDefault();
        void sendKotAndHold();
      } else if (e.key === 'F9' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        void saveBill(true);
      } else if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const d = await registerDevice(deviceName.trim() || 'Counter');
      setDeviceState(d);
      setSnapshot(await refreshSnapshot());
      toast.success(`This device is now counter ${d.code}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRefreshMenu() {
    setBusy(true);
    try {
      setSnapshot(await refreshSnapshot());
      toast.success('Menu updated.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update the menu.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-muted-foreground text-sm">Loading billing…</p>;

  if (!device) {
    return (
      <form onSubmit={handleRegister} className="grid max-w-sm gap-3">
        <h2 className="text-lg font-semibold">Set up this billing counter</h2>
        <p className="text-muted-foreground text-sm">
          Each counter gets its own bill series (C1, C2…) so counters can bill offline without
          clashing. This needs an internet connection once.
        </p>
        <Input
          value={deviceName}
          onChange={(e) => setDeviceName(e.target.value)}
          aria-label="Counter name"
          placeholder="Counter 1"
        />
        <Button type="submit" disabled={busy || !online}>
          {online ? 'Register this counter' : 'Connect to the internet to register'}
        </Button>
      </form>
    );
  }

  if (!snapshot) {
    return (
      <div className="grid max-w-sm gap-3">
        <p className="text-sm">The menu hasn&apos;t been downloaded to this counter yet.</p>
        <Button onClick={handleRefreshMenu} disabled={busy || !online}>
          {online ? 'Download menu' : 'Connect to the internet to download the menu'}
        </Button>
      </div>
    );
  }

  const pending = bills.filter(
    (b) => b.status === 'PENDING' || b.cancel?.status === 'PENDING',
  ).length;
  const canCancel = snapshot.permissions?.canCancelBills ?? false;
  const rejected = bills.filter((b) => b.status === 'REJECTED').length;
  const change = payment === 'CASH' && Number(tendered) > 0 ? Number(tendered) - totals.total : 0;
  const hasTables = (snapshot.tables?.length ?? 0) > 0;
  const itemCount = cart.reduce((s, l) => s + l.quantity, 0);
  const categoryIndex = new Map(snapshot.categories.map((c, i) => [c.id, i]));
  const orderTitle =
    activeOrder?.label ??
    (orderType === 'DINE_IN'
      ? tableLabel
        ? `Table ${tableLabel}`
        : 'Dine-in'
      : orderType === 'TAKEAWAY'
        ? 'Takeaway'
        : 'Delivery');

  const statusBar = (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {hasTables && (
        <div className="bg-muted flex rounded-lg p-0.5">
          <button
            type="button"
            onClick={backToTables}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium',
              view === 'tables' ? 'bg-background shadow-sm' : 'text-muted-foreground',
            )}
          >
            <LayoutGrid className="size-4" /> Tables
          </button>
          <button
            type="button"
            onClick={() => setView('order')}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium',
              view === 'order' ? 'bg-background shadow-sm' : 'text-muted-foreground',
            )}
          >
            <ReceiptText className="size-4" /> {view === 'order' ? orderTitle : 'Order'}
          </button>
        </div>
      )}
      <span
        className={cn(
          'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
          online
            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
            : 'bg-red-500/15 text-red-600 dark:text-red-400',
        )}
      >
        <span className={cn('size-2 rounded-full', online ? 'bg-emerald-500' : 'bg-red-500')} />
        {online ? 'Online' : 'Offline'}
      </span>
      <span className="text-muted-foreground text-xs">
        Counter <strong className="text-foreground">{device.code}</strong> · {device.name}
      </span>
      {pending > 0 && <Badge variant="outline">{pending} pending sync</Badge>}
      {rejected > 0 && <Badge variant="destructive">{rejected} rejected</Badge>}
      <div className="ml-auto flex flex-wrap gap-1.5">
        <Button variant="ghost" size="sm" onClick={() => void sync(false)} disabled={!online}>
          <RefreshCw className="size-3.5" /> Sync now
        </Button>
        <Button variant="ghost" size="sm" onClick={handleRefreshMenu} disabled={busy || !online}>
          <BookOpen className="size-3.5" /> Refresh menu
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setShowPrintSettings(true)}>
          <Printer className="size-3.5" /> Printing
        </Button>
        <Button variant="outline" size="sm" onClick={() => void openDayEnd()}>
          <Moon className="size-3.5" /> Day-end close
        </Button>
      </div>
    </div>
  );

  const recentBills = (
    <section className="grid gap-2">
      <h3 className="text-sm font-semibold">Recent bills on this counter</h3>
      {bills.length === 0 ? (
        <p className="text-muted-foreground text-sm">No bills yet.</p>
      ) : (
        <ul className="grid gap-1 text-sm" aria-label="Recent bills">
          {bills.map((bill) => (
            <li
              key={bill.clientId}
              className={cn(
                'bg-card flex flex-wrap items-center gap-2 rounded-lg border px-3 py-1.5',
                bill.status === 'REJECTED' && 'border-destructive/50',
              )}
            >
              <span className="font-mono text-xs">{bill.billNumber}</span>
              <span className="text-muted-foreground text-xs">
                {new Date(bill.billedAt).toLocaleTimeString()}
              </span>
              <span className="font-medium">{money(bill.payload.totals.total)}</span>
              <span className="text-muted-foreground text-xs">
                {bill.payload.payments.map((p) => p.method).join(' + ')}
              </span>
              <Badge
                variant={
                  bill.status === 'SYNCED'
                    ? 'secondary'
                    : bill.status === 'REJECTED'
                      ? 'destructive'
                      : 'outline'
                }
              >
                {bill.status === 'SYNCED'
                  ? 'Synced'
                  : bill.status === 'REJECTED'
                    ? 'Rejected'
                    : 'Pending'}
              </Badge>
              {bill.cancel && (
                <Badge variant="destructive">
                  Cancelled
                  {bill.cancel.status === 'PENDING'
                    ? ' · pending sync'
                    : bill.cancel.status === 'REJECTED'
                      ? ' · cancel rejected'
                      : ''}
                </Badge>
              )}
              {bill.error && <span className="text-destructive text-xs">{bill.error}</span>}
              {bill.cancel?.error && (
                <span className="text-destructive text-xs">{bill.cancel.error}</span>
              )}
              <div className="ml-auto flex gap-1">
                {canCancel &&
                  !bill.cancel &&
                  bill.status !== 'REJECTED' &&
                  (!lastCloseAt || bill.billedAt > lastCloseAt) && (
                    <Button variant="ghost" size="sm" onClick={() => setCancelTarget(bill)}>
                      Cancel
                    </Button>
                  )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPrinting({ type: 'bills', bills: [bill] })}
                >
                  Reprint
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="grid gap-4">
      {statusBar}

      {view === 'tables' && hasTables ? (
        <BillingTableView
          tables={snapshot.tables}
          runningOrders={runningOrders}
          money={money}
          onOpenTable={openTable}
          onOpenOrder={openRunningOrder}
          onNew={newOrder}
        />
      ) : (
        <div className="grid gap-3 lg:h-[calc(100vh-12.5rem)] lg:min-h-[560px] lg:grid-cols-[170px_minmax(0,1fr)_400px]">
          {/* Categories */}
          <nav
            aria-label="Categories"
            className="bg-muted/40 flex gap-1 overflow-x-auto rounded-xl border p-1.5 lg:flex-col lg:overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setCategoryId(null)}
              className={cn(
                'shrink-0 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition',
                categoryId === null
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'hover:bg-muted',
              )}
            >
              All items
            </button>
            {snapshot.categories.map((c, i) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id)}
                className={cn(
                  'flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition',
                  categoryId === c.id
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'hover:bg-muted',
                )}
              >
                <span
                  className={cn(
                    'size-2 shrink-0 rounded-full',
                    CATEGORY_DOTS[i % CATEGORY_DOTS.length],
                  )}
                />
                {c.name}
              </button>
            ))}
          </nav>

          {/* Items */}
          <div className="flex min-h-0 flex-col gap-3">
            {runningOrders.length > 0 && !hasTables && (
              <div className="flex flex-wrap items-center gap-1" aria-label="Running orders">
                <span className="text-muted-foreground mr-1 text-xs">Running:</span>
                {runningOrders.map((o) => (
                  <Button
                    key={o.id}
                    size="sm"
                    variant={activeOrder?.id === o.id ? 'default' : 'outline'}
                    onClick={() => resumeOrder(o)}
                  >
                    {o.label} · {money(cartTotals(o.cart, null).total)}
                  </Button>
                ))}
              </div>
            )}
            <div className="relative">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                ref={searchRef}
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && visibleItems[0] && query) {
                    e.preventDefault();
                    addItem(visibleItems[0]);
                  } else if (e.key === 'Escape') {
                    setQuery('');
                  }
                }}
                placeholder="Short code or item name — Enter to add"
                aria-label="Search menu"
                className="h-11 pl-9 text-base"
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {visibleItems.length === 0 ? (
                <p className="text-muted-foreground py-8 text-center text-sm">No matching items.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                  {visibleItems.map((item) => {
                    const inCart = cart
                      .filter((l) => l.menuItemId === item.id)
                      .reduce((s, l) => s + l.quantity, 0);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => addItem(item)}
                        className={cn(
                          'bg-card relative flex min-h-[78px] flex-col justify-between rounded-lg border border-l-4 p-3 text-left shadow-xs transition hover:-translate-y-px hover:shadow-md active:translate-y-0',
                          CATEGORY_BORDERS[
                            (categoryIndex.get(item.categoryId) ?? 0) % CATEGORY_BORDERS.length
                          ],
                        )}
                      >
                        <span className="pr-6 text-sm leading-tight font-semibold">
                          {item.name}
                        </span>
                        <span className="flex items-end justify-between gap-2 text-xs">
                          <span className="text-muted-foreground font-mono">
                            {item.shortCode ?? ''}
                          </span>
                          <span className="font-semibold whitespace-nowrap">
                            {item.variants.length > 0
                              ? `from ${tilePrice(Math.min(...item.variants.map((v) => v.price)))}`
                              : tilePrice(item.price)}
                          </span>
                        </span>
                        {inCart > 0 && (
                          <span className="bg-primary text-primary-foreground absolute top-2 right-2 grid size-5 place-items-center rounded-full text-[11px] font-bold">
                            {inCart}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Bill */}
          <aside className="bg-card flex min-h-0 flex-col rounded-xl border shadow-sm">
            <div className="grid gap-2 border-b p-3">
              <div className="bg-muted grid grid-cols-3 rounded-lg p-0.5">
                {(['DINE_IN', 'TAKEAWAY', 'DELIVERY'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setOrderType(t)}
                    className={cn(
                      'rounded-md py-1.5 text-sm font-medium transition',
                      orderType === t
                        ? 'bg-background shadow-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {t === 'DINE_IN' ? 'Dine-in' : t === 'TAKEAWAY' ? 'Takeaway' : 'Delivery'}
                  </button>
                ))}
              </div>
              {orderType === 'DINE_IN' && (
                <Input
                  value={tableLabel}
                  onChange={(e) => setTableLabel(e.target.value)}
                  placeholder="Table (e.g. T4)"
                  aria-label="Table"
                />
              )}
              {activeOrder && (
                <div className="flex items-center justify-between text-sm">
                  <Badge className="bg-amber-500 text-white">Running · {activeOrder.label}</Badge>
                  <Button variant="ghost" size="sm" onClick={() => void discardOrder()}>
                    Discard order
                  </Button>
                </div>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
              {cart.length === 0 ? (
                <div className="text-muted-foreground grid h-full min-h-32 place-items-center text-center text-sm">
                  <div>
                    <ReceiptText className="mx-auto mb-2 size-8 opacity-40" />
                    No items yet.
                  </div>
                </div>
              ) : (
                <ul className="divide-y" aria-label="Bill items">
                  {cart.map((line) => {
                    const sentQty = sent[line.key]?.quantity ?? 0;
                    return (
                      <li
                        key={line.key}
                        className="flex items-center justify-between gap-2 py-2 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="leading-tight font-medium">
                            {line.name}
                            {line.variantName ? ` (${line.variantName})` : ''}
                          </p>
                          {line.addons.length > 0 && (
                            <p className="text-muted-foreground text-xs">
                              + {line.addons.map((a) => a.name).join(', ')}
                            </p>
                          )}
                          <p className="text-muted-foreground text-xs">
                            {money(line.unitPrice)}
                            {sentQty > 0 && (
                              <span className="ml-1.5 text-sky-600 dark:text-sky-400">
                                · {Math.min(sentQty, line.quantity)} sent to kitchen
                              </span>
                            )}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <div className="flex items-center rounded-lg border">
                            <button
                              type="button"
                              aria-label={`Decrease ${line.name}`}
                              onClick={() =>
                                setCart((c) => setQuantity(c, line.key, line.quantity - 1))
                              }
                              className="hover:bg-muted grid size-7 place-items-center rounded-l-lg"
                            >
                              <Minus className="size-3.5" />
                            </button>
                            <span className="w-7 text-center text-sm font-semibold">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase ${line.name}`}
                              onClick={() =>
                                setCart((c) => setQuantity(c, line.key, line.quantity + 1))
                              }
                              className="hover:bg-muted grid size-7 place-items-center rounded-r-lg"
                            >
                              <Plus className="size-3.5" />
                            </button>
                          </div>
                          <span className="w-[4.5rem] text-right font-medium">
                            {money(line.unitPrice * line.quantity)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="grid gap-2 border-t p-3">
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Customer phone"
                  inputMode="tel"
                  aria-label="Customer phone"
                  className="h-8"
                />
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer name"
                  aria-label="Customer name"
                  className="h-8"
                />
              </div>
              <div className="flex gap-2">
                <Input
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="Discount"
                  inputMode="decimal"
                  aria-label="Discount"
                  className="h-8"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDiscountType((t) => (t === 'AMOUNT' ? 'PERCENT' : 'AMOUNT'))}
                  aria-label="Toggle discount type"
                >
                  {discountType === 'AMOUNT' ? '₹' : '%'}
                </Button>
              </div>

              <dl className="grid gap-0.5 text-sm">
                <div className="text-muted-foreground flex justify-between">
                  <dt>Subtotal ({itemCount} items)</dt>
                  <dd>{money(totals.subtotal)}</dd>
                </div>
                {totals.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <dt>Discount</dt>
                    <dd>−{money(totals.discountAmount)}</dd>
                  </div>
                )}
                <div className="text-muted-foreground flex justify-between text-xs">
                  <dt>CGST + SGST</dt>
                  <dd>
                    {money(totals.cgst)} + {money(totals.sgst)}
                  </dd>
                </div>
                {totals.roundOff !== 0 && (
                  <div className="text-muted-foreground flex justify-between text-xs">
                    <dt>Round off</dt>
                    <dd>{totals.roundOff.toFixed(2)}</dd>
                  </div>
                )}
                <div className="mt-1 flex items-baseline justify-between">
                  <dt className="text-base font-semibold">Grand total</dt>
                  <dd className="text-2xl font-bold tracking-tight" data-testid="bill-total">
                    {money(totals.total)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-1">
                {(['CASH', 'UPI', 'CARD'] as const).map((m) => (
                  <Button
                    key={m}
                    size="sm"
                    variant={!splitPay && payment === m ? 'default' : 'outline'}
                    onClick={() => {
                      setSplitPay(false);
                      setPayment(m);
                    }}
                  >
                    {m === 'CASH' ? 'Cash' : m}
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant={splitPay ? 'default' : 'outline'}
                  onClick={() => {
                    setSplitPay(true);
                    setPayRows((rows) =>
                      rows.length > 0 ? rows : [{ method: 'CASH', amount: String(totals.total) }],
                    );
                  }}
                >
                  Split payment
                </Button>
              </div>
              {splitPay && (
                <div className="grid gap-1 text-sm">
                  {payRows.map((row, i) => (
                    <div key={i} className="flex gap-2">
                      <select
                        aria-label={`Payment ${i + 1} method`}
                        value={row.method}
                        onChange={(e) =>
                          setPayRows((rs) =>
                            rs.map((r, j) =>
                              j === i
                                ? { ...r, method: e.target.value as PaymentRow['method'] }
                                : r,
                            ),
                          )
                        }
                        className="border-input rounded-md border bg-transparent px-2"
                      >
                        <option value="CASH">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="CARD">Card</option>
                      </select>
                      <Input
                        value={row.amount}
                        onChange={(e) =>
                          setPayRows((rs) =>
                            rs.map((r, j) => (j === i ? { ...r, amount: e.target.value } : r)),
                          )
                        }
                        inputMode="decimal"
                        aria-label={`Payment ${i + 1} amount`}
                        className="h-8"
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setPayRows((rs) => rs.filter((_, j) => j !== i))}
                      >
                        ×
                      </Button>
                    </div>
                  ))}
                  <Button
                    size="sm"
                    variant="outline"
                    className="justify-self-start"
                    onClick={() =>
                      setPayRows((rs) => [
                        ...rs,
                        {
                          method: 'UPI',
                          amount: String(
                            remainingToPay(
                              rs.map((r) => ({ method: r.method, amount: Number(r.amount) || 0 })),
                              totals.total,
                            ),
                          ),
                        },
                      ])
                    }
                  >
                    Add payment
                  </Button>
                  <p className="text-muted-foreground text-xs">
                    {validatePayments(
                      payRows.map((r) => ({ method: r.method, amount: Number(r.amount) || 0 })),
                      totals.total,
                    ) ?? 'Payments match the total.'}
                  </p>
                </div>
              )}
              {!splitPay && payment === 'CASH' && (
                <div className="flex items-center gap-2 text-sm">
                  <Input
                    value={tendered}
                    onChange={(e) => setTendered(e.target.value)}
                    placeholder="Cash received"
                    inputMode="decimal"
                    aria-label="Cash received"
                    className="h-8"
                  />
                  {change > 0 && (
                    <span className="shrink-0 font-medium text-emerald-600 dark:text-emerald-400">
                      Return {money(change)}
                    </span>
                  )}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void sendKotAndHold()}
                  disabled={busy || cart.length === 0}
                  className="rounded-lg bg-sky-600 px-2 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500 disabled:opacity-40"
                >
                  KOT / Hold (F8)
                </button>
                <Button
                  variant="outline"
                  className="h-auto py-2.5 font-semibold"
                  onClick={() => void saveBill(false)}
                  disabled={busy || cart.length === 0}
                >
                  Save
                </Button>
                <button
                  type="button"
                  onClick={() => void saveBill(true)}
                  disabled={busy || cart.length === 0}
                  className="rounded-lg bg-emerald-600 px-2 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-40"
                >
                  Save &amp; Print (F9)
                </button>
              </div>
              {cart.length > 0 && (
                <div className="flex justify-between">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowSplit(true)}
                    disabled={itemCount < 2}
                  >
                    <Scissors className="size-3.5" /> Split bill
                  </Button>
                  <Button variant="ghost" size="sm" onClick={resetBill}>
                    Clear bill
                  </Button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {recentBills}

      {optionsItem && (
        <BillingItemOptionsDialog
          item={optionsItem}
          money={money}
          onClose={() => {
            setOptionsItem(null);
            searchRef.current?.focus();
          }}
          onAdd={(line) => {
            setCart((c) => addLine(c, line));
            setOptionsItem(null);
            setQuery('');
            searchRef.current?.focus();
          }}
        />
      )}
      {showSplit && (
        <BillingSplitDialog
          cart={cart}
          discount={discount}
          money={money}
          onClose={() => setShowSplit(false)}
          onConfirm={(result) => void saveSplit(result)}
        />
      )}
      {cancelTarget && (
        <BillingCancelDialog
          billNumber={cancelTarget.billNumber}
          total={money(cancelTarget.payload.totals.total)}
          onClose={() => setCancelTarget(null)}
          onConfirm={(reason) => void confirmCancel(reason)}
        />
      )}
      {dayEnd && (
        <BillingDayEndDialog
          bills={dayEnd.bills}
          openedAt={dayEnd.openedAt}
          money={money}
          onClose={() => setDayEnd(null)}
          onConfirm={(summary, note) => void confirmDayEnd(summary, note)}
        />
      )}
      {showPrintSettings && (
        <BillingPrintSettingsDialog
          settings={printSettings}
          stations={snapshot.stations ?? []}
          receiptPrinter={snapshot.receiptPrinter ?? null}
          onClose={() => setShowPrintSettings(false)}
          onSave={(next) => {
            setPrintSettingsState(next);
            void setPrintSettings(next);
            setShowPrintSettings(false);
            toast.success('Printing settings saved for this counter.');
          }}
        />
      )}
      {printing && (
        <PrintArea>
          {printing.type === 'bills' ? (
            <>
              {(printing.kots ?? []).map((job, i) => (
                <KotSlip key={`kot-${i}`} kot={job.kot} header={job.header} />
              ))}
              {printing.bills.map((bill) => (
                <BillReceipt
                  key={bill.clientId}
                  bill={bill.payload}
                  organization={snapshot.organization}
                  money={money}
                  cancelReason={bill.cancel?.reason}
                />
              ))}
            </>
          ) : (
            <ShiftReceipt
              organization={snapshot.organization}
              deviceLabel={printing.deviceLabel}
              openedAt={printing.openedAt}
              closedAt={printing.closedAt}
              summary={printing.summary}
              note={printing.note}
              money={money}
            />
          )}
        </PrintArea>
      )}
    </div>
  );
}
