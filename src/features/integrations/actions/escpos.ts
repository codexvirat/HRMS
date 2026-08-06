import { Socket } from 'node:net';

// Pure ESC/POS byte-buffer builders, deliberately free of any Prisma/env
// import (same reasoning as pos/data/order-totals.ts: testable without
// pulling in the database). The command set implemented here is the
// well-documented common subset every ESC/POS-compatible thermal printer
// (Epson TM-series and its many clones) supports: initialize, bold on/off,
// alignment, line feed, and full paper cut. This cannot be verified against
// physical hardware in this environment — see sendToPrinter()'s doc comment.

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

function init(): number[] {
  return [ESC, 0x40]; // ESC @ — reset the printer to its default state
}

function bold(on: boolean): number[] {
  return [ESC, 0x45, on ? 1 : 0]; // ESC E n
}

function align(mode: 'left' | 'center' | 'right'): number[] {
  const n = mode === 'left' ? 0 : mode === 'center' ? 1 : 2;
  return [ESC, 0x61, n]; // ESC a n
}

function feed(lines = 1): number[] {
  return Array.from({ length: lines }, () => LF);
}

function cut(): number[] {
  return [GS, 0x56, 0x00]; // GS V 0 — full cut
}

function textBytes(value: string): number[] {
  // ESC/POS printers default to a single-byte codepage — plain ASCII is the
  // only encoding guaranteed to round-trip across every vendor's default
  // codepage, so non-ASCII characters are stripped rather than risking
  // mojibake on hardware this environment cannot test against.
  return Array.from(Buffer.from(value.replace(/[^\x20-\x7e\n]/g, ''), 'ascii'));
}

class EscPosBuilder {
  private bytes: number[] = [...init()];

  line(value = ''): this {
    this.bytes.push(...textBytes(value), LF);
    return this;
  }

  bold(value: string): this {
    this.bytes.push(...bold(true), ...textBytes(value), ...bold(false), LF);
    return this;
  }

  align(mode: 'left' | 'center' | 'right'): this {
    this.bytes.push(...align(mode));
    return this;
  }

  divider(char = '-', width = 32): this {
    return this.line(char.repeat(width));
  }

  feed(lines = 1): this {
    this.bytes.push(...feed(lines));
    return this;
  }

  cut(): this {
    this.bytes.push(...cut());
    return this;
  }

  build(): Buffer {
    return Buffer.from(this.bytes);
  }
}

export interface EscPosOrderItem {
  quantity: number;
  unitPrice: number;
  name: string;
  notes?: string | null;
}

export interface EscPosOrderInput {
  orderId: string;
  orderType: string;
  tableNames?: string;
  customerName?: string | null;
  items: EscPosOrderItem[];
  subtotal: number;
  discountAmount: number;
  tipAmount: number;
  taxAmount: number;
  total: number;
}

/** Builds the customer-facing bill/receipt for a POS order. */
export function buildReceiptEscPos(order: EscPosOrderInput): Buffer {
  const builder = new EscPosBuilder();
  builder.align('center').bold('RECEIPT').align('left');
  builder.line(`Order: ${order.orderId.slice(-8).toUpperCase()}`);
  builder.line(`Type: ${order.orderType}${order.tableNames ? ` (${order.tableNames})` : ''}`);
  if (order.customerName) builder.line(`Customer: ${order.customerName}`);
  builder.divider();

  for (const item of order.items) {
    const lineTotal = (item.quantity * item.unitPrice).toFixed(2);
    builder.line(`${item.quantity} x ${item.name}`.slice(0, 32));
    builder.line(`  @ ${item.unitPrice.toFixed(2)} = ${lineTotal}`);
  }

  builder.divider();
  builder.line(`Subtotal: ${order.subtotal.toFixed(2)}`);
  if (order.discountAmount > 0) builder.line(`Discount: -${order.discountAmount.toFixed(2)}`);
  if (order.tipAmount > 0) builder.line(`Tip: ${order.tipAmount.toFixed(2)}`);
  if (order.taxAmount > 0) builder.line(`Tax: ${order.taxAmount.toFixed(2)}`);
  builder.bold(`Total: ${order.total.toFixed(2)}`);
  builder.feed(1);
  builder.align('center').line('Thank you!').align('left');
  builder.feed(3);
  builder.cut();

  return builder.build();
}

/** Builds a kitchen order ticket (KOT) — item names/quantities/notes only, no prices. */
export function buildKotEscPos(order: EscPosOrderInput): Buffer {
  const builder = new EscPosBuilder();
  builder.align('center').bold('KITCHEN ORDER TICKET').align('left');
  builder.line(`Order: ${order.orderId.slice(-8).toUpperCase()}`);
  builder.line(`Type: ${order.orderType}${order.tableNames ? ` (${order.tableNames})` : ''}`);
  builder.divider();

  for (const item of order.items) {
    builder.bold(`${item.quantity} x ${item.name}`);
    if (item.notes) builder.line(`  Note: ${item.notes}`);
  }

  builder.feed(3);
  builder.cut();

  return builder.build();
}

export interface SendToPrinterTarget {
  ipAddress: string;
  port: number;
}

export interface SendToPrinterResult {
  success: boolean;
  error?: string;
}

/**
 * Opens a raw TCP socket to the printer's IP:port (standard ESC/POS network
 * printers listen on port 9100 — "raw"/JetDirect-style printing, no
 * protocol beyond "the bytes you send are what gets printed") and writes
 * the command buffer. This is real, correct network code — it just cannot
 * be verified against physical hardware in this environment, so every
 * failure path (connection refused, timeout, reset) is handled and
 * reported back as a typed result rather than crashing the caller.
 */
export function sendToPrinter(
  buffer: Buffer,
  target: SendToPrinterTarget,
  timeoutMs = 5000,
): Promise<SendToPrinterResult> {
  return new Promise((resolve) => {
    const socket = new Socket();
    let settled = false;

    function finish(result: SendToPrinterResult) {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    }

    socket.setTimeout(timeoutMs);
    socket.once('timeout', () =>
      finish({ success: false, error: 'Connection to printer timed out.' }),
    );
    socket.once('error', (error) => finish({ success: false, error: error.message }));

    socket.connect(target.port, target.ipAddress, () => {
      socket.write(buffer, (error) => {
        if (error) {
          finish({ success: false, error: error.message });
          return;
        }
        finish({ success: true });
      });
    });
  });
}
