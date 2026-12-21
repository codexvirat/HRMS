import { expect, test } from '@playwright/test';

/**
 * Billing core: menu with short code / variants / add-ons → counter
 * registration → online bill → OFFLINE bill (page reloaded from the
 * service worker cache) → back online → both bills synced.
 */
test('fast billing works offline and syncs when back online', async ({ page, context }) => {
  test.setTimeout(180_000);
  const stamp = Date.now();
  const password = 'Password123';

  await page.goto('/register');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Your name').fill('Billing Tester');
  await page.getByLabel('Business name').fill(`Billing Cafe ${stamp}`);
  await page.getByLabel('Email').fill(`billing-${stamp}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

  // --- Menu: category, two items, add-on group, variants ------------------
  await page.goto('/pos/menu');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Add category' }).click();
  await page.getByLabel('Name').fill('Mains');
  await page.getByRole('button', { name: 'Add category' }).last().click();
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });

  async function addItem(name: string, price: string, code: string, gst: string) {
    await page.getByRole('button', { name: 'Add item' }).click();
    await page.getByLabel('Category').click();
    await page.getByRole('option', { name: 'Mains' }).click();
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByLabel('Price').fill(price);
    await page.getByLabel('Short code (optional)').fill(code);
    await page.getByLabel('GST %').selectOption(gst);
    await page.getByRole('button', { name: 'Add item' }).last().click();
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('li', { hasText: name })).toBeVisible({ timeout: 10_000 });
  }
  await addItem('Masala Chai', '20', 'CH', '5');
  await addItem('Paneer Butter Masala', '280', 'PBM', '5');

  await page.getByRole('button', { name: 'Add add-on group' }).click();
  await page.getByLabel('Group name').fill('Extras');
  await page.getByLabel('Max (0 = no limit)').fill('2');
  await page.getByLabel('Add-on name').fill('Extra butter');
  await page.getByLabel('Add-on price').fill('30');
  await page.getByRole('button', { name: 'Save group' }).click();
  await expect(page.getByText('Add-on group saved.')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });

  const paneerRow = page.locator('li', { hasText: 'Paneer Butter Masala' });
  await paneerRow.getByRole('button', { name: 'Billing options' }).click();
  await page.getByRole('button', { name: 'Add variant' }).click();
  await page.getByLabel('Variant name').nth(0).fill('Half');
  await page.getByLabel('Variant price').nth(0).fill('180');
  await page.getByRole('button', { name: 'Add variant' }).click();
  await page.getByLabel('Variant name').nth(1).fill('Full');
  await page.getByLabel('Variant price').nth(1).fill('280');
  await page.getByLabel(/Extras/).check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(/Variants: Half 180\.00 · Full 280\.00/)).toBeVisible({
    timeout: 10_000,
  });

  // --- Counter setup (online, once) ---------------------------------------
  await page.goto('/pos/billing');
  await page.getByRole('button', { name: 'Register this counter' }).click();
  await expect(page.getByText(/Counter C1/)).toBeVisible({ timeout: 15_000 });

  // Make sure the service worker controls the page and has cached it.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.getByText(/Counter C1/)).toBeVisible({ timeout: 15_000 });

  // --- Online bill via short code -----------------------------------------
  const search = page.getByLabel('Search menu');
  await search.fill('CH');
  await search.press('Enter');
  await search.fill('CH');
  await search.press('Enter'); // merges into qty 2
  await expect(page.getByTestId('bill-total')).toHaveText('₹42.00'); // 40 + 5% = 42
  await page.getByRole('button', { name: /Settle \(F9\)/ }).click();
  await page.getByRole('button', { name: 'Settle', exact: true }).click();
  const firstBill = page.locator('li', { hasText: /C1\/\d{2}-\d{2}\/00001/ });
  await expect(firstBill.getByText('Synced')).toBeVisible({ timeout: 15_000 });

  // --- Go offline and reload the page from the service worker cache ------
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Offline', { exact: true })).toBeVisible({ timeout: 15_000 });

  await search.fill('PBM');
  await search.press('Enter');
  await page.getByRole('button', { name: /Full/ }).click();
  await page.getByRole('button', { name: /Extra butter/ }).click();
  await page.getByRole('button', { name: /^Add ·/ }).click();
  // (280 + 30) = 310, 5% GST = 15.50 → 325.50 → rounds to 326
  await expect(page.getByTestId('bill-total')).toHaveText('₹326.00');
  await page.getByLabel('Discount', { exact: true }).fill('10');
  await page.getByRole('button', { name: 'Toggle discount type' }).click(); // 10%
  // 310 − 31 = 279, +5% = 292.95 → 293
  await expect(page.getByTestId('bill-total')).toHaveText('₹293.00');
  await page.getByRole('button', { name: /Settle \(F9\)/ }).click();
  await page.getByRole('radio', { name: 'UPI' }).click();
  await page.getByRole('button', { name: 'Settle', exact: true }).click();

  const offlineBill = page.locator('li', { hasText: /C1\/\d{2}-\d{2}\/00002/ });
  await expect(offlineBill.getByText('Pending')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('1 pending sync')).toBeVisible();

  // --- Back online: the pending bill syncs by itself ----------------------
  await context.setOffline(false);
  await expect(offlineBill.getByText('Synced')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('1 pending sync')).toHaveCount(0);
});
