/**
 * Thin HTTP client for Aiosell's PMS-facing API. Never throws: every call
 * resolves to an AiosellCallResult and is written to the sync log (request
 * body + response, with no credentials — the URL carries only the partner
 * slug, and the Basic auth header is never logged).
 *
 * Endpoints, auth and limits follow apidocs.aiosell.com.
 */
import { chunk } from './aiosell.mapper';
import type {
  AiosellCredentials,
  AiosellDataType,
  AiosellInventoryPush,
  AiosellNoShowChannel,
  AiosellNoShowPush,
  AiosellRatesPush,
} from './aiosell.schema';

export type AiosellSyncKind =
  | 'INVENTORY'
  | 'RATES'
  | 'NOSHOW'
  | 'FETCH_RESERVATIONS'
  | 'FETCH_INVENTORY'
  | 'FETCH_RATES'
  | 'PROPERTY_DETAILS';

type HttpMethod = 'GET' | 'POST';

export interface SyncLogEntry {
  kind: AiosellSyncKind;
  request: { method: HttpMethod; path: string; body: unknown };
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
// Aiosell rate limit: 40 calls per minute per hotel code, across all
// endpoints; over it → 429. A date range is one updates[] entry, so a full
// 365-day push is usually a single call; very large pushes are split and
// spaced 1.6s apart (≤ ~37 calls/min).
export const MAX_UPDATES_PER_REQUEST = 200;
const CHUNK_SPACING_MS = 1_600;
const RATE_LIMIT_BACKOFF_MS = 5_000;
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

  /** No-show for a Booking.com or MakeMyTrip/Goibibo ("gommt") booking. */
  pushNoShow(bookingId: string, channel: AiosellNoShowChannel): Promise<AiosellCallResult> {
    const body: AiosellNoShowPush = { hotelCode: this.credentials.hotelCode, bookingId, channel };
    return this.post('NOSHOW', `/api/v2/cm/marknoshow/${this.slug}`, body);
  }

  /** Inventory / rates / reservations for an inclusive date window. */
  fetchData(
    type: AiosellDataType,
    params: { startDate: string; endDate: string },
  ): Promise<AiosellCallResult> {
    const kind: AiosellSyncKind =
      type === 'reservation'
        ? 'FETCH_RESERVATIONS'
        : type === 'inventory'
          ? 'FETCH_INVENTORY'
          : 'FETCH_RATES';
    return this.post(kind, `/api/v2/cm/data/${this.slug}`, {
      type,
      hotelCode: this.credentials.hotelCode,
      startDate: params.startDate,
      endDate: params.endDate,
    });
  }

  /**
   * Property configuration: the hotel's room_id / rateplan_id codes (what
   * cmRoomCode / cmRatePlanCode must match) and connected channels. Used by
   * "Test connection".
   */
  getPropertyDetails(): Promise<AiosellCallResult> {
    const hotel = encodeURIComponent(this.credentials.hotelCode);
    return this.request(
      'GET',
      'PROPERTY_DETAILS',
      `/api/v2/cm/property_details/${hotel}?partnerId=${this.slug}`,
      undefined,
    );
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

  private post(kind: AiosellSyncKind, path: string, body: unknown) {
    return this.request('POST', kind, path, body);
  }

  private async request(method: HttpMethod, kind: AiosellSyncKind, path: string, body: unknown) {
    let result = await this.attempt(method, path, body);
    if (!result.success && result.retryable) {
      await this.sleep(result.status === 429 ? RATE_LIMIT_BACKOFF_MS : RETRY_DELAY_MS);
      result = await this.attempt(method, path, body);
    }
    const { retryable: _retryable, ...outcome } = result;
    void _retryable;

    try {
      await this.deps.log({
        kind,
        request: { method, path, body: body ?? null },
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
    method: HttpMethod,
    path: string,
    body: unknown,
  ): Promise<AiosellCallResult & { retryable: boolean }> {
    const basic = Buffer.from(
      `${this.credentials.username}:${this.credentials.password}`,
      'utf8',
    ).toString('base64');
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Basic ${basic}`,
      ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
    };

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.credentials.baseUrl}${path}`, {
        method,
        headers,
        body: method === 'POST' ? JSON.stringify(body) : undefined,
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
        retryable: response.status >= 500 || response.status === 429,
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
