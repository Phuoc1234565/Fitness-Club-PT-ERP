import { expect, test as base } from '@playwright/test';
import { readdirSync } from 'node:fs';

const test = base.extend<{ monitor: void }>({
  monitor: [async ({ context, page, baseURL }, use) => {
    const root = new URL(baseURL!);
    const allowed = new Set([root.href, ...readdirSync('apps/web/showcase/dist/assets')
      .map(name => new URL('assets/' + name, root).href)]);
    const errors: string[] = [];
    await context.route('**/*', async route => {
      const request = route.request();
      if (request.method() === 'GET' && allowed.has(request.url())) return route.continue();
      errors.push(request.method() + ' ' + request.url());
      await route.abort();
    });
    await context.routeWebSocket('**/*', socket => { errors.push(socket.url()); socket.close(); });
    await context.addInitScript(() => {
      Object.defineProperty(document, 'cookie', {
        get() { console.error('Đọc cookie'); return ''; },
        set() { console.error('Ghi cookie'); },
      });
    });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('response', response => { if (!response.ok()) errors.push(String(response.status()) + ' ' + response.url()); });
    await use();
    expect(await context.cookies()).toHaveLength(0);
    expect(errors).toEqual([]);
  }, { auto: true }],
});

for (const width of [360, 390, 1280]) {
  test('Hành trình khách và hàng chờ ở ' + width + ' px', async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 840 });
    await page.goto('./');
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const link = (name: string) => page.getByRole('link', { name, exact: true });
    await expect(page.getByText('Demo portfolio', { exact: true })).toBeVisible();
    await expect(page.getByText('Dữ liệu mẫu · Không ghi vào hệ thống')).toBeVisible();
    await expect(link('GitHub ↗')).toHaveAttribute('href', 'https://github.com/Phuoc1234565/Fitness-Club-PT-ERP');
    await fits();
    await page.keyboard.press('Tab');
    await expect(link('Đến nội dung chính')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(link('Bắt đầu demo')).toBeFocused();
    await page.keyboard.press('Enter');

    const titles = ['Xem gói tập', 'Kiểm tra QR', 'Ghi nhận đã dạy', 'Xác nhận đã tập', 'Đối chiếu tiền công'];
    for (const [i, title] of titles.entries()) {
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      await expect(page.locator('[aria-current="step"]')).toContainText(title);
      await expect(page.getByText('10/10 buổi', { exact: true })).toHaveCount(i < 3 ? 1 : 0);
      if (i === 3) await expect(page.getByText('9/10 buổi', { exact: true })).toBeVisible();
      await fits();
      const hrefs = await page.getByRole('link').evaluateAll(links => links.map(node => (node as HTMLAnchorElement).href));
      expect(hrefs.every(href => href.startsWith(baseURL! + '#') || href === 'https://github.com/Phuoc1234565/Fitness-Club-PT-ERP')).toBe(true);
      if (i < 4) {
        await link('Bước tiếp theo').focus();
        await page.keyboard.press('Enter');
      }
    }
    await expect(page.getByText('150.000 ₫', { exact: true })).toHaveCount(1);
    await expect(page.getByText('1 khoản công PT', { exact: true })).toBeVisible();
    await link('Bước trước').click();
    await expect(page.getByText('9/10 buổi', { exact: true })).toBeVisible();
    await link('Bước tiếp theo').click();
    await link('Xem lại từ đầu').click();
    await expect(link('Bắt đầu demo')).toBeVisible();
    await page.goto('./#/tien-cong');
    await link('Thử hàng chờ lớp Yoga →').click();
    for (const action of ['Vào hàng chờ', 'Minh họa An hủy chỗ', 'Nhận suất']) {
      await fits();
      await link(action).click();
    }
    await expect(page.getByRole('heading', { name: 'Minh đã nhận suất Yoga' })).toBeVisible();
    await fits();
    await link('Xem lại từ đầu').click();
    await expect(link('Bắt đầu demo')).toBeVisible();
  });
}

test('Chia sẻ bước, tải lại, lịch sử, bước sai và giảm chuyển động', async ({ page, baseURL }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/da-day');
  const heading = page.getByRole('heading', { name: 'Ghi nhận đã dạy' });
  await expect(heading).toBeVisible();
  await page.reload();
  await expect(heading).toBeVisible();
  await expect(page.locator('.sc-balance')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.sc-progress span')).toHaveCSS('transition-duration', '0s');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('.sc-balance')).toHaveCSS('animation-name', 'club-rise');
  await expect(page.locator('.sc-progress span')).toHaveCSS('transform', 'matrix(0.6, 0, 0, 1, 0, 0)');
  await page.getByRole('link', { name: 'Bước tiếp theo' }).click();
  await expect(page).toHaveURL(baseURL + '#/xac-nhan');
  await expect(page.locator('.sc-progress span')).toHaveCSS('transform', 'matrix(0.8, 0, 0, 1, 0, 0)');
  await page.goBack();
  await expect(heading).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('heading', { name: 'Xác nhận đã tập' })).toBeVisible();
  await page.goto('./#/xac-nhan');
  await page.reload();
  await expect(page.getByText('9/10 buổi', { exact: true })).toBeVisible();
  await page.goto('./#/buoc-khong-co');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy bước này' })).toBeVisible();
  await page.getByRole('link', { name: 'Về đầu kịch bản' }).click();
  await expect(page.getByRole('link', { name: 'Bắt đầu demo' })).toBeVisible();
});
