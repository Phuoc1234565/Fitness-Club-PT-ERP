import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const baseURL = 'http://127.0.0.1:4179/nhip-club/';
export default defineConfig({
  testDir: '.',
  testMatch: 'tour.spec.ts',
  workers: 1,
  use: {
    baseURL,
    serviceWorkers: 'block',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_EXECUTABLE || (existsSync(edge) ? edge : undefined) },
  },
  webServer: {
    cwd: process.cwd() + '/apps/web',
    command: 'node ../../node_modules/vite/bin/vite.js preview --config vite.showcase.config.ts --port 4179 --base /nhip-club/',
    url: baseURL,
    reuseExistingServer: false,
  },
});
