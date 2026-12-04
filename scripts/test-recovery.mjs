import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';

async function snapshot(client) {
  const queries = [
    'SELECT id, status, total, remaining FROM "MembershipContract" ORDER BY id',
    'SELECT id, status, "startsAt", "contractId", rate FROM "PtBooking" ORDER BY id',
    'SELECT id, "startsAt", capacity FROM "ClassSession" ORDER BY id',
    'SELECT id, "bookingId", amount FROM "CommissionEntry" ORDER BY id'
  ];
  const rows = [];
  for (const query of queries) rows.push((await client.query(query)).rows);
  return rows;
}

async function verifiedClient(url) {
  const client = new pg.Client({connectionString: url.href});
  await client.connect();
  try {
    assert.equal((await client.query('SELECT current_database() AS db')).rows[0].db, url.pathname.slice(1));
    return client;
  } catch (error) {
    await client.end();
    throw error;
  }
}

function pgTool(command, url, args) {
  // Explicit connection inputs only. Ignore inherited service, DB, host and client options.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^PG/i.test(key)));
  env.PGPASSWORD = decodeURIComponent(url.password);
  const result = spawnSync(command, ['-w', '-h', url.hostname, '-p', url.port || '5432',
    '-U', decodeURIComponent(url.username), '-d', url.pathname.slice(1), ...args], {env, stdio: 'ignore'});
  if (result.status !== 0) throw new Error(command + ' thất bại. Kiểm tra PATH, phiên bản client và quyền trên cụm test.');
}

const sha256 = async file => createHash('sha256').update(await readFile(file)).digest('hex');

// Only called with a new, privately provisioned source created by this harness.
export async function restoreFixture(sourceUrl, admin) {
  if (sourceUrl.hostname !== '127.0.0.1' || sourceUrl.search ||
      !/^\/nhip_gd7_test_[a-f0-9]{32}$/.test(sourceUrl.pathname)) throw new Error('Sai nguồn test loopback.');
  const source = await verifiedClient(sourceUrl);
  try {
    const before = await snapshot(source);
    assert.equal(before[0].length, 2);
    assert.deepEqual(before.slice(1).map(rows => rows.length), [1, 1, 0]);
    const mark = async () => {
      const id = randomUUID();
      await source.query(`INSERT INTO "AuditLog"(id, "updatedAt", action, "requestId", outcome)
        VALUES ($1, now(), 'RECOVERY_CHECKPOINT', $1::text::uuid, 'success')`, [id]);
      return {id, acknowledged: performance.now()};
    };
    const included = await mark();
    const dir = await mkdtemp(join(tmpdir(), 'nhip-gd10-'));
    const archive = join(dir, 'fixture.dump'), copy = join(dir, 'restore.dump');
    pgTool('pg_dump', sourceUrl, ['-Fc', '--file', archive]);
    const checksum = await sha256(archive);
    await writeFile(join(dir, 'SHA256SUMS'), checksum + '  fixture.dump\n', {flag:'wx'});
    await copyFile(archive, copy);
    const excluded = await mark();
    const incident = performance.now();
    const started = performance.now();
    assert.equal(await sha256(copy), checksum, 'Sai SHA-256 của bản dùng để phục hồi.');
    const targetName = 'nhip_gd7_test_' + randomUUID().replaceAll('-', '');
    const targetUrl = new URL(sourceUrl);
    targetUrl.pathname = '/' + targetName;
    assert.notEqual(targetUrl.href, sourceUrl.href);
    // CREATE must succeed. An existing database is never accepted as a destination.
    await admin.query('CREATE DATABASE ' + targetName + ' TEMPLATE template0');
    const restored = await verifiedClient(targetUrl);
    try {
      assert.equal((await restored.query("SELECT count(*) FROM pg_tables WHERE schemaname='public'")).rows[0].count, '0');
      pgTool('pg_restore', targetUrl, ['--single-transaction', '--exit-on-error', '--no-owner', '--no-acl', copy]);
      assert.deepEqual(await snapshot(restored), before);
      const markers = await restored.query('SELECT id FROM "AuditLog" WHERE id IN ($1, $2)', [included.id, excluded.id]);
      assert.deepEqual(markers.rows, [{id: included.id}]);
      console.log('Nguồn fixture:', sourceUrl.pathname.slice(1), '· Đích mới:', targetName);
      console.log('SHA-256:', checksum, '· Kho tạm:', dir);
      console.log('Đối chiếu 2 hợp đồng, 1 lịch PT, 1 lớp, 0 khoản công trước smoke.');
      console.log('Mất 1/2 giao dịch mốc. Khoảng từ mốc khôi phục đến sự cố (ms):', Math.round(incident - included.acknowledged));
      return {targetUrl, started};
    } finally { await restored.end(); }
  } finally { await source.end(); }
}
