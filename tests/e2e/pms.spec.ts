import { expect, test } from '@playwright/test';

test('Hotel PMS: room type -> room -> guest -> reservation -> check-in -> check-out -> invoice', async ({
  page,
}) => {
  const email = `pms-${Date.now()}@example.com`;
  const password = 'Password123';

  await page.goto('/register');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Your name').fill('PMS Tester');
  await page.getByLabel('Business name').fill('PMS Test Hotel');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

  await page.goto('/pms/room-types');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Add room type' }).click();
  await page.getByLabel('Name').fill('Deluxe King');
  await page.getByLabel('Base rate / night').fill('150');
  await page.getByLabel('Capacity (guests)').fill('2');
  await page.getByRole('button', { name: 'Add room type' }).click();
  await expect(page.getByText('Deluxe King')).toBeVisible({ timeout: 10_000 });

  await page.goto('/pms/rooms');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Add room' }).click();
  await page.getByLabel('Room type').click();
  await page.getByRole('option', { name: /Deluxe King/ }).click();
  await page.getByLabel('Room number').fill('101');
  await page.getByRole('button', { name: 'Add room' }).click();
  await expect(page.getByRole('cell', { name: '101' })).toBeVisible({ timeout: 10_000 });

  await page.goto('/pms/guests');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Add guest' }).click();
  await page.getByLabel('Name').fill('Jane Doe');
  await page.getByRole('button', { name: 'Add guest' }).click();
  await expect(page.getByText('Jane Doe')).toBeVisible({ timeout: 10_000 });

  await page.goto('/pms/reservations/new');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Guest').click();
  await page.getByRole('option', { name: /Jane Doe/ }).click();

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  await page.getByLabel('Check-in').fill(fmt(today));
  await page.getByLabel('Check-out').fill(fmt(tomorrow));
  await page.getByLabel('Room type').click();
  await page.getByRole('option', { name: /Deluxe King/ }).click();
  await page.getByLabel('Room', { exact: true }).click();
  await page.getByRole('option', { name: /Room 101/ }).click();
  await page.getByRole('button', { name: 'Create reservation' }).click();
  await expect(page).toHaveURL(/\/pms\/reservations$/, { timeout: 10_000 });

  await page.getByRole('link', { name: 'Jane Doe' }).click();
  await page.getByRole('button', { name: 'Check in' }).click();
  await expect(page.getByText('Checked in')).toBeVisible({ timeout: 10_000 });

  await page.getByRole('button', { name: 'Check out' }).click();
  await expect(page.getByText('Checked out')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/Invoice INV-/)).toBeVisible();
  await expect(page.getByText('$150.00').first()).toBeVisible();

  // Dashboard reflects the new invoice
  await page.goto('/dashboard');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('$150.00').first()).toBeVisible();
});
