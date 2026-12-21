'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { BillingCancelDialog } from './billing-cancel-dialog';
import { BillingDayEndDialog } from './billing-day-end-dialog';
import { BillingSplitDialog, type SplitResult } from './billing-split-dialog';
import { BillingItemOptionsDialog } from './billing-item-options-dialog';

type PaymentMethod = BillDraft['paymentMethod'];
type OrderType = BillDraft['type'];

const SYNC_INTERVAL_MS = 60_000;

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
  const searchRef = useRef<HTMLInputElement>(null);

  const money = useMemo(() => {
    const fmt = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: snapshot?.organization.currency ?? 'INR',
      minimumFractionDigits: 2,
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
    } finally {
      setBusy(false);
    }
  }

  function resumeOrder(order: RunningOrder) {
    if (cart.length > 0 && activeOrder?.id !== order.id) {
      toast.error('Hold (KOT) or clear the current bill first.');
      return;
    }
    setActiveOrder(order);
    setCart(order.cart);
    setSent(order.sent);
    setOrderType(order.orderType);
    setTableLabel(order.tableLabel);
    setCustomerName(order.customerName);
    setCustomerPhone(order.customerPhone);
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

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant={online ? 'secondary' : 'destructive'}>
          {online ? 'Online' : 'Offline'}
        </Badge>
        <span className="text-muted-foreground">
          Counter <strong className="text-foreground">{device.code}</strong> · {device.name} · menu
          from {new Date(snapshot.generatedAt).toLocaleString()}
        </span>
        {pending > 0 && <Badge variant="outline">{pending} pending sync</Badge>}
        {rejected > 0 && <Badge variant="destructive">{rejected} rejected</Badge>}
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void sync(false)} disabled={!online}>
            Sync now
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshMenu}
            disabled={busy || !online}
          >
            Refresh menu
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowPrintSettings(true)}>
            Printing
          </Button>
          <Button variant="outline" size="sm" onClick={() => void openDayEnd()}>
            Day-end close
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_400px]">
        {/* Menu */}
        <div className="grid content-start gap-3">
          {runningOrders.length > 0 && (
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
            placeholder="Type short code or name, Enter to add  ( / to focus · F9 save & print )"
            aria-label="Search menu"
          />
          <div className="flex flex-wrap gap-1">
            <Button
              size="sm"
              variant={categoryId === null ? 'default' : 'outline'}
              onClick={() => setCategoryId(null)}
            >
              All
            </Button>
            {snapshot.categories.map((c) => (
              <Button
                key={c.id}
                size="sm"
                variant={categoryId === c.id ? 'default' : 'outline'}
                onClick={() => setCategoryId(c.id)}
              >
                {c.name}
              </Button>
            ))}
          </div>
          {visibleItems.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">No matching items.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              {visibleItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => addItem(item)}
                  className="hover:bg-muted rounded-lg border p-3 text-left text-sm transition-colors"
                >
                  <span className="block font-medium">{item.name}</span>
                  <span className="text-muted-foreground flex justify-between text-xs">
                    <span>{item.shortCode ?? ''}</span>
                    <span>
                      {item.variants.length > 0
                        ? `from ${money(Math.min(...item.variants.map((v) => v.price)))}`
                        : money(item.price)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Bill */}
        <div className="grid content-start gap-3 rounded-lg border p-3">
          <div className="flex gap-1">
            {(['TAKEAWAY', 'DINE_IN', 'DELIVERY'] as const).map((t) => (
              <Button
                key={t}
                size="sm"
                variant={orderType === t ? 'default' : 'outline'}
                onClick={() => setOrderType(t)}
              >
                {t === 'DINE_IN' ? 'Dine-in' : t === 'TAKEAWAY' ? 'Takeaway' : 'Delivery'}
              </Button>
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

          {cart.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">No items yet.</p>
          ) : (
            <ul className="grid gap-2" aria-label="Bill items">
              {cart.map((line) => (
                <li key={line.key} className="flex items-start justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {line.name}
                      {line.variantName ? ` (${line.variantName})` : ''}
                    </p>
                    {line.addons.length > 0 && (
                      <p className="text-muted-foreground text-xs">
                        + {line.addons.map((a) => a.name).join(', ')}
                      </p>
                    )}
                    <p className="text-muted-foreground text-xs">{money(line.unitPrice)} each</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Decrease ${line.name}`}
                      onClick={() => setCart((c) => setQuantity(c, line.key, line.quantity - 1))}
                    >
                      −
                    </Button>
                    <span className="w-6 text-center">{line.quantity}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Increase ${line.name}`}
                      onClick={() => setCart((c) => setQuantity(c, line.key, line.quantity + 1))}
                    >
                      +
                    </Button>
                    <span className="w-20 text-right">{money(line.unitPrice * line.quantity)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Input
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Customer phone"
              inputMode="tel"
              aria-label="Customer phone"
            />
            <Input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer name"
              aria-label="Customer name"
            />
          </div>
          <div className="flex gap-2">
            <Input
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              placeholder="Discount"
              inputMode="decimal"
              aria-label="Discount"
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

          <dl className="grid gap-1 text-sm">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{money(totals.subtotal)}</dd>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between">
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
            <div className="flex justify-between text-lg font-semibold">
              <dt>Total</dt>
              <dd data-testid="bill-total">{money(totals.total)}</dd>
            </div>
          </dl>

          <div className="flex gap-1">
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
                          j === i ? { ...r, method: e.target.value as PaymentRow['method'] } : r,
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
              />
              {change > 0 && (
                <span className="shrink-0">
                  Return <strong>{money(change)}</strong>
                </span>
              )}
            </div>
          )}

          {activeOrder && (
            <div className="flex items-center justify-between text-sm">
              <Badge variant="secondary">Running · {activeOrder.label}</Badge>
              <Button variant="ghost" size="sm" onClick={() => void discardOrder()}>
                Discard order
              </Button>
            </div>
          )}
          <Button
            variant="secondary"
            onClick={() => void sendKotAndHold()}
            disabled={busy || cart.length === 0}
          >
            KOT / Hold (F8)
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              onClick={() => void saveBill(false)}
              disabled={busy || cart.length === 0}
            >
              Save
            </Button>
            <Button onClick={() => void saveBill(true)} disabled={busy || cart.length === 0}>
              Save &amp; Print (F9)
            </Button>
          </div>
          {cart.length > 0 && (
            <div className="flex justify-between">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowSplit(true)}
                disabled={cart.reduce((s, l) => s + l.quantity, 0) < 2}
              >
                Split bill
              </Button>
              <Button variant="ghost" size="sm" onClick={resetBill}>
                Clear bill
              </Button>
            </div>
          )}
        </div>
      </div>

      <section className="grid gap-2">
        <h3 className="text-sm font-medium">Recent bills on this counter</h3>
        {bills.length === 0 ? (
          <p className="text-muted-foreground text-sm">No bills yet.</p>
        ) : (
          <ul className="grid gap-1 text-sm">
            {bills.map((bill) => (
              <li
                key={bill.clientId}
                className={cn(
                  'flex flex-wrap items-center gap-2 rounded-md border px-3 py-1.5',
                  bill.status === 'REJECTED' && 'border-destructive/50',
                )}
              >
                <span className="font-mono">{bill.billNumber}</span>
                <span className="text-muted-foreground text-xs">
                  {new Date(bill.billedAt).toLocaleTimeString()}
                </span>
                <span>{money(bill.payload.totals.total)}</span>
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
