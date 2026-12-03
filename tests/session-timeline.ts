import type { Page } from '@playwright/test';

// Opt-in timing on the member page only. Never record URLs with query strings,
// bodies, request headers, cookie values or browser storage.
export function observeSession(page: Page) {
  if (process.env.TEST_SESSION_TIMELINE !== '1') return;
  const start = Date.now();
  const allowed = new Set(['/dang-nhap', '/tong-quan', '/hop-dong', '/api/v1/auth/login', '/api/v1/auth/refresh', '/api/v1/me']);
  function record(url: string, status: string | number) {
    const path = new URL(url).pathname;
    if (allowed.has(path)) console.log(Date.now() - start, path, status);
  }
  page.on('request', request => record(request.url(), 'start'));
  page.on('response', response => record(response.url(), response.status()));
  page.on('requestfailed', request => record(request.url(), request.failure()?.errorText === 'net::ERR_ABORTED' ? 'aborted' : 'failed'));
  page.on('framenavigated', frame => {
    if (frame === page.mainFrame()) record(frame.url(), 'navigation');
  });
}
