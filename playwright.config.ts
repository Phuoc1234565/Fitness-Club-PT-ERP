import {defineConfig} from '@playwright/test';
import {existsSync} from 'node:fs';
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
export default defineConfig({testDir:'./tests',testMatch:'**/*.spec.ts',workers:1,timeout:60000,
  use:{baseURL:process.env.WEB_ORIGIN,launchOptions:{executablePath:process.env.PLAYWRIGHT_EXECUTABLE || (existsSync(edge)?edge:undefined)}}});
