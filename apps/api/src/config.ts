import { config } from 'dotenv';
import { resolve } from 'node:path';
config({ path: resolve(process.cwd(), '.env'), quiet: true });
config({ path: resolve(__dirname, '../../../' + (__dirname.includes('dist') ? '../' : '') + '.env'), quiet: true });

export const demo = () => ['development', 'test'].includes(process.env.NODE_ENV || '') && process.env.DEMO_MODE === 'true';
export const origin = () => process.env.WEB_ORIGIN || 'http://127.0.0.1:5173';
export function connectionString() {
  if (!process.env.DATABASE_URL) throw new Error('Cần cấu hình DATABASE_URL.');
  return process.env.DATABASE_URL;
}
