import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const previews = [
  { name: 'root', base: '/', port: 4180 },
  { name: 'subdirectory', base: '/nhip-club/', port: 4179 },
].map(preview => ({ ...preview, url: 'http://127.0.0.1:' + preview.port + preview.base }));
export default defineConfig({
  testDir: '.',
  testMatch: 'tour.spec.ts',
  workers: 1,
  use: {
    serviceWorkers: 'block',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_EXECUTABLE || (existsSync(edge) ? edge : undefined) },
  },
  projects: previews.map(({ name, url }) => ({ name, use: { baseURL: url } })),
  webServer: previews.map(({ url, port, base }) => ({
    cwd: process.cwd() + '/apps/web',
    command: 'node ../../node_modules/vite/bin/vite.js preview --config vite.showcase.config.ts --port ' + port + ' --base ' + base,
    url,
    reuseExistingServer: false,
  })),
});
