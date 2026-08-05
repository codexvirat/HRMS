import { expect, test } from '@playwright/test';

test('home page loads and health check succeeds', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'HRMS' })).toBeVisible();
  await expect(page.getByText('Database: connected')).toBeVisible();
  await expect(page.getByText('Redis: connected')).toBeVisible();
});
