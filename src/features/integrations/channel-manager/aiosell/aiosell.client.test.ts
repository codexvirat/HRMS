import { describe, expect, it, vi } from 'vitest';

import { AiosellClient, MAX_UPDATES_PER_REQUEST, type SyncLogEntry } from './aiosell.client';
import type { AiosellCredentials } from './aiosell.schema';

const credentials: AiosellCredentials = {
  hotelCode: 'SANDBOX-PMS',
  partnerSlug: 'hrms',
  baseUrl: 'https://live.aiosell.com',
  username: 'sandboxpms',
  password: 'super-secret-token',
  verifyWebhookAuth: false,
  webhookSecret: 'w'.repeat(43),
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function setup(responses: (Response | Error)[]) {
  const logs: SyncLogEntry[] = [];
  const fetchMock = vi.fn(async () => {
    const next = responses.shift();
    if (!next) throw new Error('no more responses');
    if (next instanceof Error) throw next;
    return next;
  });
  const client = new AiosellClient(credentials, {
    fetch: fetchMock as unknown as typeof fetch,
    log: async (entry) => {
      logs.push(entry);
    },
    sleep: async () => undefined,
  });
  return { client, fetchMock, logs };
}

const inventory = {
  hotelCode: 'SANDBOX-PMS',
  updates: [
    { startDate: '2026-12-20', endDate: '2026-12-20', rooms: [{ roomCode: 'DLX', available: 3 }] },
  ],
};

describe('AiosellClient', () => {
  it('posts inventory to the documented URL and logs it without secrets', async () => {
    const { client, fetchMock, logs } = setup([jsonResponse({ success: true })]);
    const result = await client.pushInventory(inventory);

    expect(result.success).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://live.aiosell.com/api/v2/cm/update/hrms');
    expect(JSON.parse(init.body as string)).toEqual(inventory);
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Basic ${Buffer.from('sandboxpms:super-secret-token').toString('base64')}`,
    );
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ kind: 'INVENTORY', success: true });
    expect(JSON.stringify(logs)).not.toContain('super-secret-token');
    expect(JSON.stringify(logs)).not.toContain('Basic ');
    expect(JSON.stringify(logs)).not.toContain(credentials.webhookSecret);
  });

  it('uses the rates, no-show and data endpoints', async () => {
    const { client, fetchMock } = setup([
      jsonResponse({ success: true }),
      jsonResponse({ success: true }),
      jsonResponse({ success: true, data: [] }),
    ]);
    await client.pushRates({
      hotelCode: 'SANDBOX-PMS',
      updates: [
        {
          startDate: '2026-12-20',
          endDate: '2026-12-20',
          rates: [{ roomCode: 'DLX', rateplanCode: 'EP', rate: 1 }],
        },
      ],
    });
    await client.pushNoShow('BDC-1', 'gommt');
    await client.fetchData('reservation', { startDate: '2026-12-20', endDate: '2026-12-21' });

    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
    expect(calls.map(([url]) => url)).toEqual([
      'https://live.aiosell.com/api/v2/cm/update-rates/hrms',
      'https://live.aiosell.com/api/v2/cm/marknoshow/hrms',
      'https://live.aiosell.com/api/v2/cm/data/hrms',
    ]);
    expect(JSON.parse(calls[1][1].body as string)).toEqual({
      hotelCode: 'SANDBOX-PMS',
      bookingId: 'BDC-1',
      channel: 'gommt',
    });
    expect(JSON.parse(calls[2][1].body as string)).toEqual({
      type: 'reservation',
      hotelCode: 'SANDBOX-PMS',
      startDate: '2026-12-20',
      endDate: '2026-12-21',
    });
  });

  it('fetches property details with a GET and no body', async () => {
    const { client, fetchMock } = setup([jsonResponse({ hotel_id: 'SANDBOX-PMS', rooms: [] })]);
    const result = await client.getPropertyDetails();
    expect(result.success).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      'https://live.aiosell.com/api/v2/cm/property_details/SANDBOX-PMS?partnerId=hrms',
    );
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
  });

  it('backs off and retries once on 429 (rate limit)', async () => {
    const sleeps: number[] = [];
    const responses = [
      jsonResponse({ message: 'slow down' }, 429),
      jsonResponse({ success: true }),
    ];
    const client = new AiosellClient(credentials, {
      fetch: (async () => responses.shift()!) as unknown as typeof fetch,
      log: async () => undefined,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect((await client.pushInventory(inventory)).success).toBe(true);
    expect(sleeps).toEqual([5_000]);
  });

  it('retries once on a network error', async () => {
    const { client, fetchMock, logs } = setup([
      new Error('ECONNRESET'),
      jsonResponse({ success: true }),
    ]);
    const result = await client.pushInventory(inventory);
    expect(result.success).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(logs).toHaveLength(1);
  });

  it('retries once on 5xx, then reports failure', async () => {
    const { client, fetchMock, logs } = setup([
      jsonResponse({ message: 'down' }, 503),
      jsonResponse({ message: 'still down' }, 502),
    ]);
    const result = await client.pushInventory(inventory);
    expect(result).toMatchObject({ success: false, status: 502 });
    expect(result.error).toContain('still down');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(logs[0]).toMatchObject({ success: false });
  });

  it('does not retry a 4xx and treats 200 + success:false as failure', async () => {
    const bad = setup([jsonResponse({ message: 'bad hotel' }, 400)]);
    expect((await bad.client.pushInventory(inventory)).success).toBe(false);
    expect(bad.fetchMock).toHaveBeenCalledTimes(1);

    const soft = setup([jsonResponse({ success: false, message: 'Invalid room code' })]);
    const result = await soft.client.pushInventory(inventory);
    expect(result).toMatchObject({ success: false, error: 'Invalid room code' });
  });

  it('splits large pushes into rate-limited chunks', async () => {
    const updates = Array.from({ length: MAX_UPDATES_PER_REQUEST + 5 }, (_, i) => ({
      startDate: `2027-01-${String((i % 28) + 1).padStart(2, '0')}`,
      endDate: `2027-01-${String((i % 28) + 1).padStart(2, '0')}`,
      rooms: [{ roomCode: 'DLX', available: i }],
    }));
    const { client, fetchMock, logs } = setup([
      jsonResponse({ success: true }),
      jsonResponse({ success: true }),
    ]);
    const result = await client.pushInventory({ hotelCode: 'SANDBOX-PMS', updates });
    expect(result.success).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(logs).toHaveLength(2);
  });

  it('skips the network entirely for an empty push', async () => {
    const { client, fetchMock } = setup([]);
    const result = await client.pushInventory({ hotelCode: 'SANDBOX-PMS', updates: [] });
    expect(result.success).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never throws when the logger fails', async () => {
    const client = new AiosellClient(credentials, {
      fetch: (async () => jsonResponse({ success: true })) as unknown as typeof fetch,
      log: async () => {
        throw new Error('db down');
      },
    });
    await expect(client.pushInventory(inventory)).resolves.toMatchObject({ success: true });
  });
});
