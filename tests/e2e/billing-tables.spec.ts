import { expect, test } from '@playwright/test';

/**
 * Restaurant floor view: with tables set up, Billing opens on the table
 * grid. Open a free table → add items → KOT / Hold → the table shows as
 * running with its amount → reopen → bill it → the table is free again.
 */
test('table view: hold a table, then bill it', async ({ page }) => {
  test.setTimeout(150_000);
  const stamp = Date.now();
  await page.goto('/register');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Your name').fill('Floor Tester');
  await page.getByLabel('Business name').fill(`Floor Diner ${stamp}`);
  await page.getByLabel('Email').fill(`floor-${stamp}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('Password123');
  await page.getByLabel('Confirm password').fill('Password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

  await page.goto('/pos/tables');
  await page.waitForLoadState('networkidle');
  for (const name of ['T1', 'T2']) {
    await page.getByRole('button', { name: 'Add table' }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByLabel('Capacity').fill('4');
    await page.getByRole('button', { name: 'Add table' }).last().click();
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
  }

  await page.goto('/pos/menu');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Add category' }).click();
  await page.getByLabel('Name').fill('Mains');
  await page.getByRole('button', { name: 'Add category' }).last().click();
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Category').click();
  await page.getByRole('option', { name: 'Mains' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Dal Makhani');
  await page.getByLabel('Price').fill('200');
  await page.getByLabel('Short code (optional)').fill('DM');
  await page.getByLabel('GST %').selectOption('5');
  await page.getByRole('button', { name: 'Add item' }).last().click();
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });

  // POS opens on Billing; register the counter → the floor view.
  await page.goto('/pos');
  await expect(page).toHaveURL(/\/pos\/billing/);
  await page.getByRole('button', { name: 'Register this counter' }).click();
  await expect(page.getByRole('button', { name: 'Table T1, free' })).toBeVisible({
    timeout: 15_000,
  });

  // Open T2, add 2 × dal, hold.
  await page.getByRole('button', { name: 'Table T2, free' }).click();
  await expect(page.getByLabel('Table', { exact: true })).toHaveValue('T2');
  const search = page.getByLabel('Search menu');
  await search.fill('DM');
  await search.press('Enter');
  await search.fill('DM');
  await search.press('Enter');
  await page.getByRole('button', { name: /^KOT \(F8\)/ }).click();

  // Back on the floor: T2 is running with its amount (400 + 5% = ₹420).
  const t2 = page.getByRole('button', { name: 'Table T2, running' });
  await expect(t2).toBeVisible({ timeout: 10_000 });
  await expect(t2).toContainText('₹420.00');
  await expect(page.getByText('Running (1)')).toBeVisible();

  // Reopen, add one more item, KOT again — the order must stay open.
  await t2.click();
  await expect(page.getByText('Running · Table T2')).toBeVisible();
  await expect(page.getByText('2 sent to kitchen')).toBeVisible();
  await search.fill('DM');
  await search.press('Enter');
  await page.getByRole('button', { name: /^KOT \(F8\)/ }).click();
  await expect(t2).toContainText('₹630.00', { timeout: 10_000 }); // 3 × 200 + 5%

  // Print the bill for the guest: still open, table shows "bill printed".
  await t2.click();
  await expect(page.getByText('3 sent to kitchen')).toBeVisible();
  await page.getByRole('button', { name: /Print bill/ }).click();
  await expect(page.getByText(/stays open until you settle/)).toBeVisible();
  await page.getByRole('button', { name: 'Tables', exact: true }).click();
  const printed = page.getByRole('button', { name: 'Table T2, bill printed' });
  await expect(printed).toBeVisible();

  // Settle it.
  await printed.click();
  await page.getByRole('button', { name: /Settle \(F9\)/ }).click();
  await page.getByRole('radio', { name: 'UPI' }).click();
  await page.getByRole('button', { name: 'Settle', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Table T2, free' })).toBeVisible({
    timeout: 10_000,
  });
  await expect(
    page
      .getByRole('list', { name: 'Recent bills' })
      .locator('li', { hasText: /C1\/\d{2}-\d{2}\/00001/ }),
  ).toBeVisible();

  await expect(
    page
      .getByRole('list', { name: 'Recent bills' })
      .locator('li', { hasText: /C1\/\d{2}-\d{2}\/00001/ })
      .getByText('Synced'),
  ).toBeVisible({ timeout: 15_000 });

  // The bill is in Bills history.
  await page.goto('/pos/bills');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText(/C1\/\d{2}-\d{2}\/00001/)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('cell', { name: '₹630.00' })).toBeVisible();
});
