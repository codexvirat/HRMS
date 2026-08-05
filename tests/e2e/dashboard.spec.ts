import { expect, test } from '@playwright/test';

test('dashboard renders shell, stat cards, and real staff/activity data', async ({ page }) => {
  const email = `dash-${Date.now()}@example.com`;
  const password = 'Password123';

  await page.goto('/register');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Your name').fill('Dash User');
  await page.getByLabel('Business name').fill('Dash Hotels');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

  // Sidebar shell
  await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByText('Hotel PMS', { exact: true })).toBeVisible();
  await expect(page.getByText('Soon').first()).toBeVisible();

  // Stat cards (honest zero state — no PMS/POS/Finance data source yet)
  await expect(page.getByText('Revenue', { exact: true })).toBeVisible();
  await expect(page.getByText('Occupancy', { exact: true })).toBeVisible();

  // Widgets that depend on future modules show empty states
  await expect(page.getByText('No reservations yet')).toBeVisible();
  await expect(page.getByText('No orders yet')).toBeVisible();
  await expect(page.getByText('No alerts')).toBeVisible();

  // Widgets backed by real data
  await expect(page.getByText('Staff (1)')).toBeVisible();
  await expect(page.getByText('Dash User', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('created the organization')).toBeVisible();
});
