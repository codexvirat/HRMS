/**
 * Browser client for the local print bridge (tools/print-bridge). Works
 * offline — the bridge runs on this computer. Never throws: every call
 * resolves to { ok, error? }.
 */
import { bytesToBase64 } from '../data/escpos-writer';
import type { KotPrinter } from '../data/kot';

const TIMEOUT_MS = 6000;

export async function bridgeHealth(bridgeUrl: string): Promise<{ ok: boolean; error?: string }> {
  if (!bridgeUrl) return { ok: false, error: 'Print bridge is turned off.' };
  try {
    const res = await fetch(`${bridgeUrl.replace(/\/+$/, '')}/health`, {
      signal: AbortSignal.timeout(2500),
    });
    return res.ok ? { ok: true } : { ok: false, error: `Bridge answered HTTP ${res.status}` };
  } catch {
    return { ok: false, error: 'Print bridge not reachable — is it running on this computer?' };
  }
}

export async function bridgePrint(
  bridgeUrl: string,
  printer: KotPrinter,
  bytes: Uint8Array,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${bridgeUrl.replace(/\/+$/, '')}/print`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        host: printer.ipAddress,
        port: printer.port,
        data: bytesToBase64(bytes),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = await res.json().catch(() => null);
    return res.ok && body?.ok
      ? { ok: true }
      : { ok: false, error: body?.error ?? `Bridge answered HTTP ${res.status}` };
  } catch {
    return { ok: false, error: 'Print bridge not reachable.' };
  }
}
