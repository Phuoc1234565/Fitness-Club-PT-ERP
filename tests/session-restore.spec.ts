import { expect, test } from '@playwright/test';
import pg from 'pg';
import { observeSession } from './session-timeline';

for (const endpoint of ['auth/refresh', 'me']) {
  test('Khôi phục sau lỗi 503 tại ' + endpoint, async ({ page }) => {
    // Playwright can intercept a document's fetch, but not a SharedWorker's.
    // Exercise the direct-fetch fallback at refresh and the worker flow at /me.
    if (endpoint === 'auth/refresh') {
      await page.addInitScript(() => Object.defineProperty(window, 'SharedWorker', { value: undefined }));
    }
    await page.goto('/hop-dong');
    await page.getByLabel('Email').fill('member@invite.example');
    await page.getByLabel('Mật khẩu').fill(process.env.INVITE_MEMBER_PASSWORD!);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page.getByText(/Còn 10\/10 buổi/)).toBeVisible();
    const unavailable = '**/api/v1/' + endpoint;
    await page.route(unavailable, route => route.fulfill({ status: 503 }));
    await page.reload();
    await expect(page.getByRole('alert')).toContainText('Không kết nối được');
    await expect(page).toHaveURL(/\/hop-dong$/);
    await expect(page.getByLabel('Email')).toHaveCount(0);
    await expect(page.getByText(/Còn \d+\/\d+ buổi/)).toHaveCount(0);
    await page.unroute(unavailable);
    await page.getByRole('button', { name: 'Thử lại' }).click();
    await expect(page.getByText(/Còn 10\/10 buổi/)).toBeVisible();
    await expect(page).toHaveURL(/\/hop-dong$/);
  });
}

test('Hội viên tải lại liên tiếp và hết hạn phiên trên đường dẫn hợp đồng', async ({ page }) => {
  observeSession(page);
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill('member@invite.example');
  await page.getByLabel('Mật khẩu').fill(process.env.INVITE_MEMBER_PASSWORD!);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible();
  await page.goto('/hop-dong');
  for (let i = 0; i < 3; i++) await page.reload();
  await expect(page.getByText(/Còn 10\/10 buổi/)).toBeVisible();
  await expect(page).toHaveURL(/\/hop-dong$/);
  await expect(page.getByRole('link', { name: 'Quầy check-in' })).toHaveCount(0);

  // The harness provisions this member in a fresh invite-only test database.
  const target = new URL(process.env.DATABASE_URL!);
  expect(target.pathname).toMatch(/^\/nhip_gd7_test_[0-9a-f]{32}$/);
  expect(process.env.SHOWCASE_TARGET).toBe(target.hostname + ':' + (target.port || '5432') + target.pathname);
  const db = new pg.Client({ connectionString: target.href });
  await db.connect();
  try {
    const identity = await db.query('SELECT current_database() AS name');
    expect('/' + identity.rows[0].name).toBe(target.pathname);
    const expired = await db.query(`UPDATE "RefreshSession" SET "expiresAt" = now()
      WHERE "userId" = (SELECT id FROM "User" WHERE email = $1) AND "usedAt" IS NULL`,
    ['member@invite.example']);
    expect(expired.rowCount).toBeGreaterThan(0);
  } finally {
    await db.end();
  }
  await page.reload();
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect(page.getByText(/Còn 10\/10 buổi/)).toHaveCount(0);
});
