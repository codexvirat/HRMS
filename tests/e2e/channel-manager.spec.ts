import { expect, test, type Page } from '@playwright/test';

/**
 * Last room can't be double-booked; Aiosell setup → OTA webhook booking →
 * shows as an unassigned OTA reservation → staff assign a room.
 *
 * The Aiosell base URL points at https://localhost:9 so no request ever
 * reaches the real Aiosell — outbound pushes simply fail and are logged.
 */
const fmt = (d: Date) => d.toISOString().slice(0, 10);
const daysFromNow = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

async function createReservation(page: Page, checkIn: Date, checkOut: Date) {
  await page.goto('/pms/reservations/new');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Guest').click();
  await page.getByRole('option', { name: /Jane Doe/ }).click();
  await page.getByLabel('Check-in').fill(fmt(checkIn));
  await page.getByLabel('Check-out').fill(fmt(checkOut));
  await page.getByLabel('Room type').click();
  await page.getByRole('option', { name: /Deluxe King/ }).click();
  await page.getByLabel('Room', { exact: true }).click();
  await page.getByRole('option', { name: /Room 101/ }).click();
  await page.getByRole('button', { name: 'Create reservation' }).click();
}

test('channel manager: last-room lock, Aiosell setup, OTA booking, room assignment', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const stamp = Date.now();
  const password = 'Password123';

  await page.goto('/register');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Your name').fill('Channel Tester');
  await page.getByLabel('Business name').fill(`Channel Hotel ${stamp}`);
  await page.getByLabel('Email').fill(`channel-${stamp}@example.com`);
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

  // 1. The only room: first booking succeeds, the second for the same night is refused.
  await createReservation(page, daysFromNow(10), daysFromNow(11));
  await expect(page).toHaveURL(/\/pms\/reservations$/, { timeout: 10_000 });
  await createReservation(page, daysFromNow(10), daysFromNow(11));
  await expect(page.getByText(/sold out|no longer available/i).first()).toBeVisible({
    timeout: 10_000,
  });

  // 2. Aiosell setup.
  await page.goto('/integrations/channels');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Add channel' }).click();
  await page.getByRole('combobox', { name: 'Channel' }).click();
  await page.getByRole('option', { name: 'Aiosell (Channel Manager)' }).click();
  await page.getByRole('button', { name: 'Add channel' }).click();
  await expect(page.getByText('Aiosell channel manager')).toBeVisible({ timeout: 10_000 });

  const hotelCode = `E2E-${stamp}`;
  await page.getByRole('button', { name: 'Configure' }).click();
  await page.getByLabel('Hotel code').fill(hotelCode);
  await page.getByLabel('Partner slug').fill('hrms');
  await page.getByLabel('API username').fill('e2e-user');
  await page.getByLabel('API password').fill('e2e-pass');
  await page.getByLabel('Base URL').fill('https://localhost:9');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Aiosell settings saved.')).toBeVisible({ timeout: 10_000 });

  page.once('dialog', (dialog) => dialog.accept()); // "replace the existing URL?"
  await page.getByRole('button', { name: /Generate (new )?webhook URL/ }).click();
  const urlInput = page.locator('input[readonly]');
  await expect(urlInput).toHaveValue(/\/api\/webhooks\/aiosell\//, { timeout: 10_000 });
  const webhookUrl = await urlInput.inputValue();
  await page.keyboard.press('Escape');

  await page.locator('input[name^="roomCode:"]').fill('DLX');
  await page.getByRole('button', { name: 'Add rate plan' }).click();
  await page.getByLabel('Rate plan code').fill('DLX-EP');
  await page.getByRole('button', { name: 'Add rate plan' }).click();
  await page.getByLabel('Rate plan code').nth(1).fill('DLX-CP');
  await page.getByLabel('Add-on').nth(1).fill('40');
  await expect(page.getByText('= 190 on base-rate nights')).toBeVisible();
  await page.getByRole('button', { name: 'Save mapping' }).click();
  await expect(page.getByText('Mapped · 2 rate plans')).toBeVisible({ timeout: 10_000 });

  // 3. An OTA booking arrives through the webhook.
  const webhookPath = new URL(webhookUrl).pathname;
  const response = await page.request.post(webhookPath, {
    data: {
      action: 'book',
      hotelCode,
      channel: 'Booking.com',
      bookingId: `BDC-${stamp}`,
      checkin: fmt(daysFromNow(20)),
      checkout: fmt(daysFromNow(22)),
      pah: true,
      guest: { firstName: 'Ota', lastName: 'Guest', phone: `9${String(stamp).slice(-9)}` },
      rooms: [{ roomCode: 'DLX', rateplanCode: 'DLX-CP', prices: [{ sellRate: 190 }] }],
    },
  });
  expect(await response.json()).toEqual({
    success: true,
    message: 'Reservation Updated Successfully',
  });

  // 4. It shows as an unassigned OTA reservation; staff assign the room.
  await page.goto('/pms/reservations');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('OTA · Booking.com')).toBeVisible();
  await page.getByRole('link', { name: 'Ota Guest' }).click();
  await expect(page.getByText('Pay at hotel')).toBeVisible();
  await expect(page.getByText('DLX-CP')).toBeVisible();
  await expect(page.getByText('No room assigned')).toBeVisible();
  await page.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Room 101' }).click();
  await page.getByRole('button', { name: 'Assign room' }).click();
  await expect(page.getByText('Deluxe King · Room 101')).toBeVisible({ timeout: 10_000 });

  // 5. The outbound pushes are visible in the sync log.
  await page.goto('/integrations/channels');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('WEBHOOK BOOK')).toBeVisible();
  await expect(page.getByText('INVENTORY').first()).toBeVisible();
  await expect(page.getByText('RATES').first()).toBeVisible();
});
