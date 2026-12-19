/**
 * Thin HTTP client for Aiosell's PMS-facing API. Never throws: every call
 * resolves to an AiosellCallResult and is written to the sync log (request
 * body + response, with no credentials — the URL carries only the partner
 * slug and the optional token goes in a header that is never logged).
 *
 * Endpoints are from Aiosell's public docs — confirm in the sandbox (§9).
 */
import { chunk } from './aiosell.mapper';
import type {
  AiosellCredentials,
  AiosellDataType,
  AiosellInventoryPush,
  AiosellNoShowPush,
  AiosellRatesPush,
} from './aiosell.schema';

export type AiosellSyncKind =
  'INVENTORY' | 'RATES' | 'NOSHOW' | 'FETCH_RESERVATIONS' | 'FETCH_INVENTORY' | 'FETCH_RATES';

export interface SyncLogEntry {
  kind: AiosellSyncKind;
  request: { method: 'POST'; path: string; body: unknown };
  response: unknown;
  success: boolean;
  error?: string;
}

export type SyncLogger = (entry: SyncLogEntry) => Promise<void>;

export interface AiosellCallResult {
  success: boolean;
  status?: number;
  data?: unknown;
  error?: string;
}

export interface AiosellClientDeps {
  log: SyncLogger;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

const TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 500;
// TODO(aiosell §9.6): docs mention ~30 updates/sec. Until Aiosell confirms
// what counts as an "update", cap each request at 30 updates[] entries and
// space chunked requests just over a second apart.
export const MAX_UPDATES_PER_REQUEST = 30;
const CHUNK_SPACING_MS = 1_100;
const MAX_LOGGED_RESPONSE_CHARS = 20_000;

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function truncateForLog(value: unknown): unknown {
  const json = typeof value === 'string' ? value : JSON.stringify(value ?? null);
  if (json.length <= MAX_LOGGED_RESPONSE_CHARS) return value ?? null;
  return { truncated: true, preview: json.slice(0, MAX_LOGGED_RESPONSE_CHARS) };
}

export class AiosellClient {
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(
    private readonly credentials: AiosellCredentials,
    private readonly deps: AiosellClientDeps,
  ) {
    this.fetchImpl = deps.fetch ?? fetch;
    this.sleep = deps.sleep ?? defaultSleep;
  }

  pushInventory(payload: AiosellInventoryPush): Promise<AiosellCallResult> {
    return this.postChunked('INVENTORY', `/api/v2/cm/update/${this.slug}`, payload);
  }

  pushRates(payload: AiosellRatesPush): Promise<AiosellCallResult> {
    return this.postChunked('RATES', `/api/v2/cm/update-rates/${this.slug}`, payload);
  }

  /** Booking.com no-show. TODO(aiosell §9): confirm hotelId = our hotelCode. */
  pushNoShow(bookingId: string, partner = 'booking.com'): Promise<AiosellCallResult> {
    const body: AiosellNoShowPush = { hotelId: this.credentials.hotelCode, bookingId, partner };
    return this.post('NOSHOW', '/api/v2/cm/noshow', body);
  }

  /**
   * TODO(aiosell §9): the request parameters of the data endpoint beyond
   * `type` aren't documented publicly — startDate/endDate are a best guess.
   */
  fetchData(
    type: AiosellDataType,
    params: { startDate: string; endDate: string } & Record<string, unknown>,
  ): Promise<AiosellCallResult> {
    const kind: AiosellSyncKind =
      type === 'reservation'
        ? 'FETCH_RESERVATIONS'
        : type === 'inventory'
          ? 'FETCH_INVENTORY'
          : 'FETCH_RATES';
    return this.post(kind, `/api/v2/cm/data/${this.slug}`, {
      hotelCode: this.credentials.hotelCode,
      type,
      ...params,
    });
  }

  private get slug(): string {
    return encodeURIComponent(this.credentials.partnerSlug);
  }

  private async postChunked<T extends { hotelCode: string; updates: unknown[] }>(
    kind: AiosellSyncKind,
    path: string,
    payload: T,
  ): Promise<AiosellCallResult> {
    if (payload.updates.length === 0) return { success: true, data: { skipped: 'no updates' } };
    const chunks = chunk(payload.updates, MAX_UPDATES_PER_REQUEST);
    let last: AiosellCallResult = { success: true };
    const errors: string[] = [];
    for (const [i, updates] of chunks.entries()) {
      if (i > 0) await this.sleep(CHUNK_SPACING_MS);
      last = await this.post(kind, path, { ...payload, updates });
      if (!last.success) errors.push(last.error ?? 'unknown error');
    }
    return errors.length === 0
      ? last
      : { success: false, status: last.status, error: errors.join('; ') };
  }

  private async post(kind: AiosellSyncKind, path: string, body: unknown) {
    let result = await this.attempt(path, body);
    if (!result.success && result.retryable) {
      await this.sleep(RETRY_DELAY_MS);
      result = await this.attempt(path, body);
    }
    const { retryable: _retryable, ...outcome } = result;
    void _retryable;

    try {
      await this.deps.log({
        kind,
        request: { method: 'POST', path, body },
        response: truncateForLog(outcome.data),
        success: outcome.success,
        error: outcome.error,
      });
    } catch {
      // Logging must never turn a completed call into a failure.
    }
    return outcome;
  }

  private async attempt(
    path: string,
    body: unknown,
  ): Promise<AiosellCallResult & { retryable: boolean }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    // TODO(aiosell §9.1): header name/scheme unconfirmed; Bearer is a guess.
    if (this.credentials.apiToken) headers.Authorization = `Bearer ${this.credentials.apiToken}`;

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.credentials.baseUrl}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { success: false, error: `Network error: ${message}`, retryable: true };
    }

    const text = await response.text().catch(() => '');
    let data: unknown = text;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // Non-JSON body — keep the text.
    }

    if (!response.ok) {
      return {
        success: false,
        status: response.status,
        data,
        error: `HTTP ${response.status}${aiosellMessage(data) ? `: ${aiosellMessage(data)}` : ''}`,
        retryable: response.status >= 500,
      };
    }

    // Aiosell reports some failures as 200 + { success: false, message }.
    if (data && typeof data === 'object' && (data as { success?: unknown }).success === false) {
      return {
        success: false,
        status: response.status,
        data,
        error: aiosellMessage(data) ?? 'Aiosell returned success: false',
        retryable: false,
      };
    }

    return { success: true, status: response.status, data, retryable: false };
  }
}

function aiosellMessage(data: unknown): string | undefined {
  if (data && typeof data === 'object') {
    const msg =
      (data as { message?: unknown; error?: unknown }).message ??
      (data as { error?: unknown }).error;
    if (typeof msg === 'string') return msg;
  }
  return undefined;
}
