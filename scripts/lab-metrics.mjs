import { createServer } from 'node:http';
import pg from 'pg';

// Deliberately separate from both the web server and its deployment environment.
if (!URL.canParse(process.env.LAB_DATABASE_URL)) throw new Error('Cần LAB_DATABASE_URL hợp lệ.');
const url = new URL(process.env.LAB_DATABASE_URL);
if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.hostname !== '127.0.0.1' ||
    url.search || !/^\/(?:fitness_test_|nhip_gd7_test_)[0-9a-f]{32}$/.test(url.pathname)) {
  throw new Error('Cần một database loopback do test runner tạo.');
}
const pool = new pg.Pool({ connectionString: url.href, max: 2, options: '-c default_transaction_read_only=on' });
pool.on('error', () => console.error('Kết nối thu thập metrics đã đóng.'));
const server = createServer(async (req, res) => {
  if (req.method !== 'GET' || req.url !== '/metrics') return res.writeHead(404).end();
  try {
    const { rows } = await pool.query(`SELECT current_database() AS db, count(*) AS failures
      FROM "AuditLog" WHERE action = 'LOGIN_FAILED' AND "createdAt" BETWEEN now() - interval '5 minutes' AND now()`);
    if ('/' + rows[0].db !== url.pathname) throw new Error();
    res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8' });
    res.end('# HELP nhip_login_failures_5m Rejected credentials in the last five minutes.\n' +
      '# TYPE nhip_login_failures_5m gauge\nnhip_login_failures_5m ' + rows[0].failures + '\n');
  } catch {
    res.writeHead(503).end();
  }
});
server.listen(9464, '127.0.0.1');
