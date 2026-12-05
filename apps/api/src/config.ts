import { config } from 'dotenv';
import { resolve } from 'node:path';
config({ path: resolve(process.cwd(), '.env'), quiet: true });
config({ path: resolve(__dirname, '../../../' + (__dirname.includes('dist') ? '../' : '') + '.env'), quiet: true });

export const demo = () => ['development', 'test'].includes(process.env.NODE_ENV || '') && process.env.DEMO_MODE === 'true';
export const origin = () => process.env.WEB_ORIGIN ||
  (process.env.RENDER==='true' && process.env.SERVE_WEB==='true' && process.env.RENDER_EXTERNAL_URL) ||
  'http://127.0.0.1:5173';
export function permitsWebOrigin(value: unknown): value is string {
  return typeof value === 'string' && (value === origin() || (!!process.env.WEB_SECONDARY_ORIGIN && value === process.env.WEB_SECONDARY_ORIGIN));
}
export function validateEnvironment() {
  const mode=process.env.NODE_ENV || '';
  const protectedMode=mode==='staging' || mode==='production';
  const web=new URL(origin());
  const secondary=process.env.WEB_SECONDARY_ORIGIN;
  if (secondary && (!URL.canParse(secondary) || new URL(secondary).protocol!=='https:' || new URL(secondary).origin!==secondary)) {
    throw new Error('WEB_SECONDARY_ORIGIN must be an exact HTTPS origin.');
  }
  const database=new URL(connectionString());
  const port=Number(process.env.PORT || 3100);
  if (!['development','test','staging','production'].includes(mode) ||
      !['postgres:','postgresql:'].includes(database.protocol) || !database.hostname ||
      !['http:','https:'].includes(web.protocol) || web.origin!==origin() ||
      !Number.isInteger(port) || port<1 || port>65535 ||
      (protectedMode && (web.protocol!=='https:' || process.env.DEMO_MODE==='true' ||
        ['DEMO_PASSWORD','OFFLINE_SIGNING_KEY','TEST_ADMIN_URL','TEST_REDIS_URL'].some(key=>!!process.env[key]))) ||
      (process.env.OFFLINE_SIGNING_KEY && process.env.OFFLINE_SIGNING_KEY.length<32))
    throw new Error('Cấu hình môi trường chưa hợp lệ.');
}
export function connectionString() {
  if (!process.env.DATABASE_URL) throw new Error('Cần cấu hình DATABASE_URL.');
  return process.env.DATABASE_URL;
}
