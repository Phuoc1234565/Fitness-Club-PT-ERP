import {defineConfig} from '@playwright/test';
import {existsSync} from 'node:fs';
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const pin=process.env.TEST_LOOPBACK_SPKI;
const args=pin && process.env.WEB_ORIGIN?.startsWith('https://127.0.0.1:')?['--ignore-certificate-errors-spki-list='+pin]:[];
export default defineConfig({testDir:'./tests',testIgnore:'**/static/**',testMatch:'**/*.spec.ts',workers:1,timeout:60000,
  use:{baseURL:process.env.WEB_ORIGIN,launchOptions:{args,executablePath:process.env.PLAYWRIGHT_EXECUTABLE || (existsSync(edge)?edge:undefined)}}});
