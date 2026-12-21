import { expect, test, type Page } from '@playwright/test';

/**
 * Split payment → split bill (one order → two bills) → cancel a bill while
 * OFFLINE → day-end close while offline (cash short by ₹10) → back online:
 * everything syncs and the manager's Day-end report shows it.
 */
async function setUp(page: Page, stamp: number) {
  await page.goto('/register');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Your name').fill('Split Tester');
  await page.getByLabel('Business name').fill(`Split Cafe ${stamp}`);
  await page.getByLabel('Email').fill(`split-${stamp}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('Password123');
  await page.getByLabel('Confirm password').fill('Password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

  await page.goto('/pos/menu');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Add category' }).click();
  await page.getByLabel('Name').fill('Snacks');
  await page.getByRole('button', { name: 'Add category' }).last().click();
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
  for (const [name, price, code] of [
    ['Chai', '20', 'CH'],
    ['Samosa', '30', 'SM'],
  ]) {
    await page.getByRole('button', { name: 'Add item' }).click();
    await page.getByLabel('Category').click();
    await page.getByRole('option', { name: 'Snacks' }).click();
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByLabel('Price').fill(price);
    await page.getByLabel('Short code (optional)').fill(code);
    await page.getByLabel('GST %').selectOption('5');
    await page.getByRole('button', { name: 'Add item' }).last().click();
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
  }

  await page.goto('/pos/billing');
  await page.getByRole('button', { name: 'Register this counter' }).click();
  await expect(page.getByText(/Counter C1/)).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByText(/Counter C1/)).toBeVisible({ timeout: 15_000 });
}

async function add(page: Page, code: string, times = 1) {
  const search = page.getByLabel('Search menu');
  for (let i = 0; i < times; i++) {
    await search.fill(code);
    await search.press('Enter');
  }
}

const billRow = (page: Page, seq: string) =>
  page.locator('li', { hasText: new RegExp(`C1/\\d{2}-\\d{2}/${seq}`) });

test('split payment, split bill, offline cancel and day-end close', async ({ page, context }) => {
  test.setTimeout(240_000);
  await setUp(page, Date.now());

  // 1. Split payment: 2 chai + 1 samosa = 70 + 5% = 73.50 → 74; ₹50 cash + ₹24 UPI.
  await add(page, 'CH', 2);
  await add(page, 'SM');
  await expect(page.getByTestId('bill-total')).toHaveText('₹74.00');
  await page.getByRole('button', { name: /Settle \(F9\)/ }).click();
  await page.getByRole('radio', { name: 'Split' }).click();
  await page.getByLabel('Payment 1 amount').fill('50');
  await page.getByRole('button', { name: 'Add payment' }).click();
  await expect(page.getByLabel('Payment 2 amount')).toHaveValue('24');
  await expect(page.getByText('Payments match the total.')).toBeVisible();
  await page.getByRole('button', { name: 'Settle', exact: true }).click();
  await expect(billRow(page, '00001').getByText('Synced')).toBeVisible({ timeout: 15_000 });

  // 2. Split bill: 4 chai + 2 samosa → bill 1 (2 chai + 1 samosa, cash), bill 2 (same, UPI).
  await add(page, 'CH', 4);
  await add(page, 'SM', 2);
  await page.getByRole('button', { name: 'Split bill' }).click();
  await page.getByRole('button', { name: 'Add Chai to bill 2' }).click();
  await page.getByRole('button', { name: 'Add Chai to bill 2' }).click();
  await page.getByRole('button', { name: 'Add Samosa to bill 2' }).click();
  await page.getByLabel('Payment for bill 2').selectOption('UPI');
  await page.getByRole('button', { name: /Save 2 bills/ }).click();
  await expect(billRow(page, '00002').getByText('Synced')).toBeVisible({ timeout: 15_000 });
  await expect(billRow(page, '00003').getByText('Synced')).toBeVisible({ timeout: 15_000 });

  // 3. Offline: cancel bill 2.
  await context.setOffline(true);
  await expect(page.getByText('Offline', { exact: true })).toBeVisible({ timeout: 20_000 });
  await billRow(page, '00002').getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Customer left' }).click();
  await page.getByRole('button', { name: 'Cancel bill' }).click();
  await expect(billRow(page, '00002').getByText('Cancelled · pending sync')).toBeVisible();

  // 4. Offline day-end: cash expected = 500 float + 50 (bill 1; bill 2 cancelled, bill 3 UPI).
  await page.getByRole('button', { name: 'Day-end close' }).click();
  await page.getByLabel('Opening cash (float)').fill('500');
  await page.getByLabel('Cash counted in drawer').fill('540');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Expected cash')).toBeVisible();
  await expect(dialog.getByText('₹550.00')).toBeVisible();
  await expect(dialog.getByText('Short by')).toBeVisible();
  await dialog.getByLabel('Day-end note').fill('Gave change from tips jar');
  await page.getByRole('button', { name: /Close day/ }).click();
  await expect(page.getByText('Day closed.')).toBeVisible();
  // Closed bills can no longer be cancelled.
  await expect(billRow(page, '00003').getByRole('button', { name: 'Cancel' })).toHaveCount(0);

  // 5. Back online: the cancel and the close sync.
  await context.setOffline(false);
  await expect(billRow(page, '00002').getByText('Cancelled', { exact: true })).toBeVisible({
    timeout: 30_000,
  });

  // 6. Manager's day-end report.
  await page.goto('/pos/day-end');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('Customer left')).toBeVisible();
  await expect(page.getByText('Gave change from tips jar')).toBeVisible();
  await expect(page.getByText('-₹10.00')).toBeVisible();
  const counterRow = page.getByRole('row', { name: /C1 · Counter 1/ }).first();
  // 2 active bills (00001 ₹74 + 00003 ₹74), 1 cancelled, total ₹148.
  await expect(counterRow.getByRole('cell').nth(1)).toHaveText('2');
  await expect(counterRow.getByRole('cell').nth(2)).toHaveText('1');
  await expect(counterRow.getByRole('cell').last()).toHaveText('₹148.00');
});
