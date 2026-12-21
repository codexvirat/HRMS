/**
 * ESC/POS command writer with no Node or browser dependencies (plain
 * number arrays → Uint8Array), so the same bytes can be produced on the
 * server (integrations/actions/escpos.ts) and in the offline billing screen
 * (sent to the local print bridge). Implements the common subset every
 * ESC/POS-compatible thermal printer supports.
 */

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

/** ASCII-only (the one encoding every printer's default codepage shares); ₹ becomes "Rs." */
export function toPrinterText(value: string): string {
  return value.replace(/₹\s?/g, 'Rs.').replace(/[^\x20-\x7e\n]/g, '');
}

function textBytes(value: string): number[] {
  const text = toPrinterText(value);
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) out.push(text.charCodeAt(i));
  return out;
}

export class EscPosWriter {
  private readonly bytes: number[] = [ESC, 0x40]; // ESC @ — initialize

  constructor(readonly width = 32) {}

  line(value = ''): this {
    this.bytes.push(...textBytes(value), LF);
    return this;
  }

  bold(value: string): this {
    this.bytes.push(ESC, 0x45, 1, ...textBytes(value), ESC, 0x45, 0, LF);
    return this;
  }

  /** Double width + height — for KOT item lines a cook can read from a distance. */
  large(value: string): this {
    this.bytes.push(GS, 0x21, 0x11, ...textBytes(value), GS, 0x21, 0x00, LF);
    return this;
  }

  align(mode: 'left' | 'center' | 'right'): this {
    this.bytes.push(ESC, 0x61, mode === 'left' ? 0 : mode === 'center' ? 1 : 2);
    return this;
  }

  /** Left and right text on one line, padded to the paper width. */
  pair(left: string, right: string): this {
    const l = toPrinterText(left);
    const r = toPrinterText(right);
    const space = Math.max(1, this.width - l.length - r.length);
    return this.line(`${l}${' '.repeat(space)}${r}`);
  }

  divider(char = '-'): this {
    return this.line(char.repeat(this.width));
  }

  feed(lines = 1): this {
    for (let i = 0; i < lines; i++) this.bytes.push(LF);
    return this;
  }

  cut(): this {
    this.bytes.push(GS, 0x56, 0x00); // GS V 0 — full cut
    return this;
  }

  toBytes(): Uint8Array {
    return Uint8Array.from(this.bytes);
  }
}

/** Base64 for JSON transport to the print bridge (browser and Node safe). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
