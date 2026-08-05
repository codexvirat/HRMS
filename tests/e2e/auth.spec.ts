import { expect, test } from '@playwright/test';

test('unauthenticated user is redirected away from /dashboard', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
});

test('register -> dashboard -> sign out -> login works end-to-end', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;
  const password = 'Password123';

  await page.goto('/register');
  await page.waitForLoadState('networkidle');

  await page.getByLabel('Your name').fill('E2E User');
  await page.getByLabel('Business name').fill('E2E Test Co');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 });
  await expect(page.getByRole('heading', { name: 'Welcome, E2E User' })).toBeVisible();

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });

  await page.waitForLoadState('networkidle');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 });
});
