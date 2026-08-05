import { expect, test } from '@playwright/test';

test('home page renders hero and nav', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', { name: 'The enterprise operating system for hospitality' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Pricing' }).first()).toBeVisible();
});

test('health API reports connected dependencies', async ({ request }) => {
  const response = await request.get('/api/health');
  const body = await response.json();

  expect(body.success).toBe(true);
  expect(body.data).toEqual({ db: true, cache: true });
});

test('contact form shows server-validated field errors', async ({ page }) => {
  await page.goto('/contact');
  await page.waitForLoadState('networkidle');

  await page.getByLabel('Name').fill('Jane Doe');
  await page.getByLabel('Email').fill('jane@example.com');
  await page.getByLabel('Message').fill('too short');
  await page.getByRole('button', { name: 'Send message' }).click();

  await expect(page.getByText('Message must be at least 10 characters')).toBeVisible();
});
