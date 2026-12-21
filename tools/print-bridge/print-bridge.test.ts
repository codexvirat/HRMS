// @vitest-environment node
import net from 'node:net';
import type { AddressInfo } from 'node:net';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — plain .mjs tool without type declarations
import { createBridgeServer, isAllowedPrinterHost } from './print-bridge.mjs';

const ORIGIN = 'https://pos.example.com';

describe('isAllowedPrinterHost', () => {
  it('allows private LAN IPv4 only', () => {
    for (const ok of ['192.168.1.50', '10.0.0.7', '172.16.4.2', '172.31.255.1', '169.254.1.1']) {
      expect(isAllowedPrinterHost(ok)).toBe(true);
    }
    for (const bad of ['8.8.8.8', '172.32.0.1', '127.0.0.1', 'printer.local', '999.1.1.1', '']) {
      expect(isAllowedPrinterHost(bad)).toBe(false);
    }
    expect(isAllowedPrinterHost('127.0.0.1', { allowLoopback: true })).toBe(true);
  });
});

describe('bridge server', () => {
  let bridgeUrl: string;
  let printerPort: number;
  const received: Buffer[] = [];
  const servers: { close: () => void }[] = [];

  beforeAll(async () => {
    // A fake network printer that records what it receives.
    const printer = net.createServer((socket) => {
      const chunks: Buffer[] = [];
      socket.on('data', (c) => chunks.push(c));
      socket.on('end', () => received.push(Buffer.concat(chunks)));
    });
    await new Promise<void>((r) => printer.listen(0, '127.0.0.1', r));
    printerPort = (printer.address() as AddressInfo).port;

    const bridge = createBridgeServer({ origins: [ORIGIN], allowLoopback: true });
    await new Promise<void>((r) => bridge.listen(0, '127.0.0.1', r));
    bridgeUrl = `http://127.0.0.1:${(bridge.address() as AddressInfo).port}`;
    servers.push(printer, bridge);
  });

  afterAll(() => servers.forEach((s) => s.close()));

  it('answers the CORS / private-network preflight for allowed origins only', async () => {
    const ok = await fetch(`${bridgeUrl}/print`, {
      method: 'OPTIONS',
      headers: { Origin: ORIGIN, 'Access-Control-Request-Private-Network': 'true' },
    });
    expect(ok.status).toBe(204);
    expect(ok.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(ok.headers.get('access-control-allow-private-network')).toBe('true');

    const evil = await fetch(`${bridgeUrl}/print`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example' },
    });
    expect(evil.status).toBe(403);
  });

  it('delivers the bytes to the printer', async () => {
    const bytes = Buffer.from([0x1b, 0x40, 0x48, 0x69, 0x0a, 0x1d, 0x56, 0x00]);
    const res = await fetch(`${bridgeUrl}/print`, {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        host: '127.0.0.1',
        port: printerPort,
        data: bytes.toString('base64'),
      }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    await new Promise((r) => setTimeout(r, 50));
    expect(received.at(-1)).toEqual(bytes);
  });

  it('rejects other origins, public printer IPs and unreachable printers', async () => {
    const post = (origin: string, body: unknown) =>
      fetch(`${bridgeUrl}/print`, {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    expect(
      (await post('https://evil.example', { host: '127.0.0.1', port: printerPort, data: 'G0A=' }))
        .status,
    ).toBe(403);
    expect((await post(ORIGIN, { host: '8.8.8.8', port: 9100, data: 'G0A=' })).status).toBe(400);
    const down = await post(ORIGIN, { host: '127.0.0.1', port: 1, data: 'G0A=' });
    expect(down.status).toBe(502);
    expect((await down.json()).ok).toBe(false);
  });

  it('reports health', async () => {
    const res = await fetch(`${bridgeUrl}/health`, { headers: { Origin: ORIGIN } });
    expect(await res.json()).toMatchObject({ ok: true });
  });
});
