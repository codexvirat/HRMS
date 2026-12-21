import { expect, test, type Page } from '@playwright/test';

/**
 * Two counters + the kitchen display: counter A sends a KOT for table T1,
 * counter B sees T1 running, the kitchen sees the ticket and works it,
 * B adds an item and settles, and A's floor shows T1 free again.
 */
async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('Password123');
  await page.getByRole('button', { name: /sign in|log in/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

async function addItem(page: Page, code: string) {
  const search = page.getByLabel('Search menu');
  await search.fill(code);
  await search.press('Enter');
}

test('running tables and KOTs are shared across counters and the kitchen', async ({ browser }) => {
  test.setTimeout(180_000);
  const stamp = Date.now();
  const email = `multi-${stamp}@example.com`;

  const ctxA = await browser.newContext();
  const a = await ctxA.newPage();
  await a.goto('/register');
  await a.waitForLoadState('networkidle');
  await a.getByLabel('Your name').fill('Multi Tester');
  await a.getByLabel('Business name').fill(`Multi Cafe ${stamp}`);
  await a.getByLabel('Email').fill(email);
  await a.getByLabel('Password', { exact: true }).fill('Password123');
  await a.getByLabel('Confirm password').fill('Password123');
  await a.getByRole('button', { name: 'Create account' }).click();
  await expect(a).toHaveURL(/\/dashboard/, { timeout: 15_000 });

  await a.goto('/pos/tables');
  await a.waitForLoadState('networkidle');
  await a.getByRole('button', { name: 'Add table' }).click();
  await a.getByLabel('Name').fill('T1');
  await a.getByLabel('Capacity').fill('4');
  await a.getByRole('button', { name: 'Add table' }).last().click();
  await expect(a.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });

  await a.goto('/pos/menu');
  await a.waitForLoadState('networkidle');
  await a.getByRole('button', { name: 'Add category' }).click();
  await a.getByLabel('Name').fill('Mains');
  await a.getByRole('button', { name: 'Add category' }).last().click();
  await expect(a.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
  for (const [name, price, code] of [
    ['Paneer Tikka', '250', 'PT'],
    ['Butter Naan', '50', 'BN'],
  ]) {
    await a.getByRole('button', { name: 'Add item' }).click();
    await a.getByLabel('Category').click();
    await a.getByRole('option', { name: 'Mains' }).click();
    // The dropdown shows the chosen category's name, not its id.
    await expect(a.getByLabel('Category')).toContainText('Mains');
    await a.getByLabel('Name', { exact: true }).fill(name);
    await a.getByLabel('Price').fill(price);
    await a.getByLabel('Short code (optional)').fill(code);
    await a.getByRole('button', { name: 'Add item' }).last().click();
    await expect(a.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
  }

  // Counter A.
  await a.goto('/pos/billing');
  await a.getByLabel('Counter name').fill('Counter A');
  await a.getByRole('button', { name: 'Register this counter' }).click();
  await expect(a.getByRole('button', { name: 'Table T1, free' })).toBeVisible({ timeout: 15_000 });

  // Counter B (same restaurant, another computer).
  const ctxB = await browser.newContext();
  const b = await ctxB.newPage();
  await login(b, email);
  await b.goto('/pos/billing');
  await b.getByLabel('Counter name').fill('Counter B');
  await b.getByRole('button', { name: 'Register this counter' }).click();
  await expect(b.getByRole('button', { name: 'Table T1, free' })).toBeVisible({ timeout: 15_000 });

  // A: T1 → 2 paneer → KOT.
  await a.getByRole('button', { name: 'Table T1, free' }).click();
  await addItem(a, 'PT');
  await addItem(a, 'PT');
  await a.getByRole('button', { name: /^KOT \(F8\)/ }).click();
  await expect(a.getByRole('button', { name: 'Table T1, running' })).toBeVisible({
    timeout: 10_000,
  });

  // B sees it (pulled from the server).
  await b.getByRole('button', { name: 'Sync now' }).click();
  await expect(b.getByRole('button', { name: 'Table T1, running' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(b.getByRole('button', { name: 'Table T1, running' })).toContainText('₹500.00');

  // Kitchen display shows the ticket; the cook starts it.
  const k = await ctxA.newPage();
  await k.goto('/pos/kitchen');
  await k.waitForLoadState('networkidle');
  const ticket = k.locator('article', { hasText: 'Table T1' });
  await expect(ticket).toContainText('KOT #1', { timeout: 15_000 });
  await expect(ticket).toContainText('2 × Paneer Tikka');
  await ticket.getByRole('button', { name: 'Start' }).click();
  await expect(k.getByRole('region', { name: 'Preparing' }).locator('article')).toHaveCount(1, {
    timeout: 10_000,
  });

  // B adds a naan to T1 and sends it; the kitchen gets only the naan.
  await b.getByRole('button', { name: 'Table T1, running' }).click();
  await expect(b.getByText('2 sent to kitchen')).toBeVisible();
  await addItem(b, 'BN');
  await b.getByRole('button', { name: /^KOT \(F8\)/ }).click();
  await expect(b.getByRole('button', { name: 'Table T1, running' })).toContainText('₹550.00', {
    timeout: 10_000,
  });
  await expect
    .poll(
      async () => {
        await k.reload();
        return k.getByRole('region', { name: 'New' }).locator('article').allInnerTexts();
      },
      { timeout: 20_000 },
    )
    .toEqual([expect.stringMatching(/1 × Butter Naan/)]);

  // B settles T1; A's floor frees the table after its next sync.
  await b.getByRole('button', { name: 'Table T1, running' }).click();
  await b.getByRole('button', { name: /Settle \(F9\)/ }).click();
  await b.getByRole('button', { name: 'Settle', exact: true }).click();
  await expect(b.getByRole('button', { name: 'Table T1, free' })).toBeVisible({ timeout: 10_000 });
  await expect(async () => {
    await a.getByRole('button', { name: 'Sync now' }).click();
    await expect(a.getByRole('button', { name: 'Table T1, free' })).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 20_000 });

  await ctxA.close();
  await ctxB.close();
});
