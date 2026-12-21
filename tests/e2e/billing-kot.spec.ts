import net from 'node:net';
import type { AddressInfo } from 'node:net';

import { expect, test, type Page } from '@playwright/test';

/**
 * KOT routing end to end with REAL TCP: three fake network printers
 * (Kitchen, Bar, Receipt) and the real print bridge. A dine-in table is put
 * on hold (KOT to Kitchen + Bar), resumed, changed (+1 paneer, mojito
 * removed) and billed: only the change is sent — 1 paneer to the Kitchen,
 * a CANCEL to the Bar — and the bill prints silently on the receipt printer.
 */
interface FakePrinter {
  port: number;
  jobs: string[];
  close: () => void;
}

async function fakePrinter(): Promise<FakePrinter> {
  const jobs: string[] = [];
  const server = net.createServer((socket) => {
    const chunks: Buffer[] = [];
    socket.on('data', (c) => chunks.push(c));
    socket.on('end', () => jobs.push(Buffer.concat(chunks).toString('latin1')));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return { port: (server.address() as AddressInfo).port, jobs, close: () => server.close() };
}

async function addPrinter(page: Page, name: string, type: 'Receipt' | 'Kitchen', port: number) {
  await page.getByRole('button', { name: 'Add printer' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Type').click();
  await page.getByRole('option', { name: type }).click();
  await page.getByLabel('IP address').fill('127.0.0.1');
  await page.getByLabel('Port').fill(String(port));
  await page.getByRole('button', { name: 'Add printer' }).last().click();
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
}

test('KOT per station via the print bridge; only changes are sent', async ({ page }) => {
  test.setTimeout(150_000);
  const kitchen = await fakePrinter();
  const bar = await fakePrinter();
  const receipt = await fakePrinter();
  // Dynamic import: Playwright compiles specs to CommonJS, the bridge is ESM.
  const bridgePath = '../../tools/print-bridge/print-bridge.mjs';
  const { createBridgeServer } = await import(/* webpackIgnore: true */ bridgePath);
  const bridge = createBridgeServer({ origins: ['http://localhost:3000'], allowLoopback: true });
  await new Promise<void>((r) => bridge.listen(0, '127.0.0.1', r));
  const bridgeUrl = `http://127.0.0.1:${(bridge.address() as AddressInfo).port}`;

  try {
    const stamp = Date.now();
    await page.goto('/register');
    await page.waitForLoadState('networkidle');
    await page.getByLabel('Your name').fill('KOT Tester');
    await page.getByLabel('Business name').fill(`KOT Bistro ${stamp}`);
    await page.getByLabel('Email').fill(`kot-${stamp}@example.com`);
    await page.getByLabel('Password', { exact: true }).fill('Password123');
    await page.getByLabel('Confirm password').fill('Password123');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

    // Printers.
    await page.goto('/integrations/printers');
    await page.waitForLoadState('networkidle');
    await addPrinter(page, 'Kitchen printer', 'Kitchen', kitchen.port);
    await addPrinter(page, 'Bar printer', 'Kitchen', bar.port);
    await addPrinter(page, 'Front receipt', 'Receipt', receipt.port);

    // Menu, stations and routing.
    await page.goto('/pos/menu');
    await page.waitForLoadState('networkidle');
    for (const [station, printer] of [
      ['Kitchen', 'Kitchen printer'],
      ['Bar', 'Bar printer'],
    ]) {
      await page.getByRole('button', { name: 'Add station' }).click();
      await page.getByLabel('Station name').fill(station);
      await page.getByLabel('Printer').selectOption({ label: `${printer} · 127.0.0.1` });
      await page.getByRole('button', { name: 'Save station' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
    }
    for (const [category, item, price, code, station] of [
      ['Food', 'Paneer Tikka', '250', 'PT', 'Kitchen'],
      ['Drinks', 'Mojito', '180', 'MJ', 'Bar'],
    ]) {
      await page.getByRole('button', { name: 'Add category' }).click();
      await page.getByLabel('Name').fill(category);
      await page.getByRole('button', { name: 'Add category' }).last().click();
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
      await page
        .getByLabel(`KOT station for ${category}`)
        .selectOption({ label: `KOT → ${station}` });
      await expect(page.getByText(`${category} KOTs → ${station}`)).toBeVisible();
      await page.getByRole('button', { name: 'Add item' }).click();
      await page.getByLabel('Category').click();
      await page.getByRole('option', { name: category }).click();
      await page.getByLabel('Name', { exact: true }).fill(item);
      await page.getByLabel('Price').fill(price);
      await page.getByLabel('Short code (optional)').fill(code);
      await page.getByLabel('GST %').selectOption('5');
      await page.getByRole('button', { name: 'Add item' }).last().click();
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
    }

    // Counter + printing settings.
    await page.goto('/pos/billing');
    await page.getByRole('button', { name: 'Register this counter' }).click();
    await expect(page.getByText(/Counter C1/)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Printing' }).click();
    await page.getByLabel('Print bridge address').fill(bridgeUrl);
    await page.getByRole('button', { name: 'Test bridge' }).click();
    await expect(page.getByText('Print bridge is running.')).toBeVisible();
    await expect(page.getByText(/Kitchen → Kitchen printer/)).toBeVisible();
    await page.getByRole('button', { name: 'Save', exact: true }).click();

    const search = page.getByLabel('Search menu');
    const add = async (code: string) => {
      await search.fill(code);
      await search.press('Enter');
    };

    // Table T4: 2 paneer + 1 mojito → KOT / Hold.
    await page.getByRole('button', { name: 'Dine-in' }).click();
    await page.getByLabel('Table', { exact: true }).fill('T4');
    await add('PT');
    await add('PT');
    await add('MJ');
    await page.getByRole('button', { name: /^KOT \(F8\)/ }).click();
    await expect(page.getByText('KOT sent to Bar, Kitchen')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: /Table T4/ })).toBeVisible();

    await expect.poll(() => kitchen.jobs.length).toBe(1);
    expect(kitchen.jobs[0]).toContain('KOT #1 - KITCHEN');
    expect(kitchen.jobs[0]).toContain('DINE-IN  TABLE T4');
    expect(kitchen.jobs[0]).toContain('2 x Paneer Tikka');
    expect(kitchen.jobs[0]).not.toContain('Mojito');
    await expect.poll(() => bar.jobs.length).toBe(1);
    expect(bar.jobs[0]).toContain('KOT #1 - BAR');
    expect(bar.jobs[0]).toContain('1 x Mojito');

    // Resume T4: +1 paneer, remove the mojito, then bill.
    await page.getByRole('button', { name: /Table T4/ }).click();
    await expect(page.getByText('Running · Table T4')).toBeVisible();
    await add('PT');
    await page.getByRole('button', { name: 'Decrease Mojito' }).click();
    await page.getByRole('button', { name: /Settle \(F9\)/ }).click();
    await page.getByRole('button', { name: /Settle & Print/ }).click();

    await expect.poll(() => kitchen.jobs.length).toBe(2);
    expect(kitchen.jobs[1]).toContain('KOT #2 - KITCHEN');
    expect(kitchen.jobs[1]).toContain('1 x Paneer Tikka');
    expect(kitchen.jobs[1]).toMatch(/Bill C1\/\d{2}-\d{2}\/00001/);
    await expect.poll(() => bar.jobs.length).toBe(2);
    expect(bar.jobs[1]).toContain('CANCEL 1 x Mojito');
    await expect.poll(() => receipt.jobs.length).toBe(1);
    expect(receipt.jobs[0]).toContain('TAX INVOICE');
    expect(receipt.jobs[0]).toContain('3 x Paneer Tikka');
    expect(receipt.jobs[0]).toContain('TOTAL  Rs.788.00'); // 750 + 5% = 787.50 → 788
    expect(receipt.jobs[0]).not.toContain('Mojito');

    // The held order is gone once billed.
    await expect(page.getByRole('button', { name: /Table T4/ })).toHaveCount(0);
  } finally {
    bridge.close();
    kitchen.close();
    bar.close();
    receipt.close();
  }
});
