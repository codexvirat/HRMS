import { expect, test } from '@playwright/test';

test('Restaurant POS: menu -> table -> order -> kitchen -> checkout -> table freed', async ({
  page,
}) => {
  const email = `pos-${Date.now()}@example.com`;
  const password = 'Password123';

  await page.goto('/register');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Your name').fill('POS Tester');
  await page.getByLabel('Business name').fill('POS Test Bistro');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

  // Menu
  await page.goto('/pos/menu');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Add category' }).click();
  await page.getByLabel('Name').fill('Starters');
  await page.getByRole('button', { name: 'Add category' }).click();
  await expect(page.getByText('Starters')).toBeVisible({ timeout: 10_000 });

  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Category').click();
  await page.getByRole('option', { name: 'Starters' }).click();
  await page.getByLabel('Name').fill('Spring Rolls');
  await page.getByLabel('Price').fill('8');
  await page.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByText('Spring Rolls')).toBeVisible({ timeout: 10_000 });

  // Table
  await page.goto('/pos/tables');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Add table' }).click();
  await page.getByLabel('Name').fill('T1');
  await page.getByLabel('Capacity').fill('4');
  await page.getByRole('button', { name: 'Add table' }).click();
  await expect(page.getByText('T1', { exact: true })).toBeVisible({ timeout: 10_000 });

  // Dine-in order
  await page.goto('/pos/orders/new');
  await page.waitForLoadState('networkidle');
  await page.getByRole('checkbox', { name: 'T1 (4)' }).click();
  await page.getByRole('button', { name: 'Create order' }).click();
  await expect(page).toHaveURL(/\/pos\/orders\/c[a-z0-9]{20,}$/, { timeout: 10_000 });
  await expect(page.getByText('Dine-in · T1')).toBeVisible();

  await page.getByLabel('Item').click();
  await page.getByRole('option', { name: /Spring Rolls/ }).click();
  await page.getByLabel('Qty').fill('2');
  await page.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByText('2 x Spring Rolls')).toBeVisible({ timeout: 10_000 });

  // Kitchen: advance through the full status lifecycle
  await page.goto('/pos/kitchen');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Start preparing' }).click();
  await expect(page.getByRole('button', { name: 'Mark ready' })).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Mark ready' }).click();
  await expect(page.getByRole('button', { name: 'Mark served' })).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Mark served' }).click();
  await expect(page.getByText('Nothing here.').first()).toBeVisible({ timeout: 10_000 });

  // Checkout with tip/tax adjustments and a payment (split-bill capable)
  await page.goto('/pos/orders');
  await page.waitForLoadState('networkidle');
  await page.getByText('Dine-in · T1').click();
  await expect(page).toHaveURL(/\/pos\/orders\/c[a-z0-9]{20,}$/);

  await page.locator('#tipAmount').fill('2');
  await page.locator('#taxAmount').fill('1');
  await page.getByRole('button', { name: 'Update totals' }).click();
  await expect(page.getByText('₹19.00').first()).toBeVisible({ timeout: 10_000 }); // 16 + 2 + 1

  await page.getByRole('button', { name: 'Record payment' }).click();
  await expect(page.getByText('PAID')).toBeVisible({ timeout: 10_000 });

  // Table freed — a fresh navigation may briefly race the dev-server's RSC
  // refresh, so retry the navigation itself rather than just re-polling
  // the already-rendered DOM.
  await expect
    .poll(
      async () => {
        await page.goto('/pos/tables');
        await page.waitForLoadState('networkidle');
        return (await page.getByRole('link', { name: 'Finish order on T1' }).count()) === 0;
      },
      { timeout: 15_000 },
    )
    .toBe(true);

  // Public QR menu
  await page.goto('/pos/menu');
  await page.waitForLoadState('networkidle');
  const menuLink = await page.locator('a[href*="/menu/"]').getAttribute('href');
  expect(menuLink).toBeTruthy();
  await page.goto(menuLink!);
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('Spring Rolls')).toBeVisible();

  // Dashboard reflects the revenue
  await page.goto('/dashboard');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('$19.00').first()).toBeVisible();
});
