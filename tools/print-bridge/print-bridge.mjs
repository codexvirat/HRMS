#!/usr/bin/env node
/**
 * HRMS print bridge — run this on each billing counter's computer.
 *
 * Browsers can't open raw TCP connections, and a cloud-hosted server can't
 * reach printers on the restaurant's LAN (and isn't there at all when the
 * internet is down). This tiny local HTTP server receives ready-made
 * ESC/POS bytes from the billing screen and writes them to the network
 * printer (port 9100), so KOTs and bills print instantly, silently, and
 * offline.
 *
 *   node print-bridge.mjs --origin https://your-app.example.com
 *
 * Options (or environment variables):
 *   --port <n>        PRINT_BRIDGE_PORT     listen port (default 9123, on 127.0.0.1 only)
 *   --origin <url>    PRINT_BRIDGE_ORIGINS  app origin(s) allowed to print, comma-separated
 *                                           (default http://localhost:3000)
 *
 * Safety: listens on 127.0.0.1 only; only the configured origins may call
 * it (CORS); it only connects to private-LAN IPv4 printers (10/8,
 * 172.16/12, 192.168/16, 169.254/16) — never to the internet.
 *
 * No dependencies — Node 18+ only.
 */
import http from 'node:http';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

export const VERSION = '1.0.0';
const MAX_BODY_BYTES = 256 * 1024;
const PRINTER_TIMEOUT_MS = 5000;

/** True for private-LAN IPv4 addresses (and loopback when allowed). */
export function isAllowedPrinterHost(host, { allowLoopback = false } = {}) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(host ?? ''));
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if ([m[1], m[2], m[3], m[4]].some((o) => Number(o) > 255)) return false;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  if (allowLoopback && a === 127) return true;
  return false;
}

/** Writes bytes to host:port over raw TCP; resolves { ok, error? }. */
export function sendToPrinter(host, port, bytes, timeoutMs = PRINTER_TIMEOUT_MS) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(timeoutMs);
    socket.once('timeout', () => finish({ ok: false, error: 'Printer timed out' }));
    socket.once('error', (e) => finish({ ok: false, error: e.message }));
    socket.connect(port, host, () => {
      socket.end(bytes, () => finish({ ok: true }));
    });
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/**
 * @param {{ origins: string[], allowLoopback?: boolean, send?: typeof sendToPrinter }} options
 */
export function createBridgeServer({ origins, allowLoopback = false, send = sendToPrinter }) {
  const allowed = new Set(origins.map((o) => o.replace(/\/+$/, '')));

  return http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    const originOk = origin && allowed.has(origin);
    const json = (status, body) => {
      res.writeHead(status, {
        'Content-Type': 'application/json',
        ...(originOk ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}),
      });
      res.end(JSON.stringify(body));
    };

    if (req.method === 'OPTIONS') {
      if (!originOk) return json(403, { ok: false, error: 'Origin not allowed' });
      res.writeHead(204, {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        // Chrome Private Network Access: a public site calling localhost.
        'Access-Control-Allow-Private-Network': 'true',
        'Access-Control-Max-Age': '600',
        Vary: 'Origin',
      });
      return res.end();
    }

    if (origin && !originOk) return json(403, { ok: false, error: 'Origin not allowed' });

    if (req.method === 'GET' && req.url === '/health') {
      return json(200, { ok: true, version: VERSION });
    }

    if (req.method === 'POST' && req.url === '/print') {
      let body;
      try {
        body = JSON.parse(await readBody(req));
      } catch {
        return json(400, { ok: false, error: 'Invalid JSON body' });
      }
      const host = String(body?.host ?? '');
      const port = Number(body?.port ?? 9100);
      if (!isAllowedPrinterHost(host, { allowLoopback })) {
        return json(400, { ok: false, error: `Printer ${host} is not a private LAN address` });
      }
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        return json(400, { ok: false, error: 'Invalid port' });
      }
      const bytes = Buffer.from(String(body?.data ?? ''), 'base64');
      if (bytes.length === 0) return json(400, { ok: false, error: 'Nothing to print' });
      const result = await send(host, port, bytes);
      return json(result.ok ? 200 : 502, result);
    }

    json(404, { ok: false, error: 'Not found' });
  });
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--port') args.port = argv[++i];
    else if (argv[i] === '--origin')
      args.origin = [args.origin, argv[++i]].filter(Boolean).join(',');
  }
  return args;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = parseArgs(process.argv.slice(2));
  const port = Number(args.port ?? process.env.PRINT_BRIDGE_PORT ?? 9123);
  const origins = String(args.origin ?? process.env.PRINT_BRIDGE_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  createBridgeServer({ origins }).listen(port, '127.0.0.1', () => {
    console.log(`HRMS print bridge ${VERSION} on http://127.0.0.1:${port}`);
    console.log(`Accepting print jobs from: ${origins.join(', ')}`);
  });
}
