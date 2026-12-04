import assert from 'node:assert/strict';

const origin = process.env.WEB_ORIGIN;
if (process.env.NODE_ENV !== 'test' || process.env.DEMO_MODE !== 'false' ||
    !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin) || !URL.canParse(process.env.DATABASE_URL)) {
  throw new Error('Smoke phục hồi chỉ dành cho API của test runner trên loopback.');
}
const database = new URL(process.env.DATABASE_URL);
assert.ok(database.hostname === '127.0.0.1' && !database.search && /^\/nhip_gd7_test_[a-f0-9]{32}$/.test(database.pathname));
assert.ok(process.env.SHOWCASE_TARGET === database.hostname + ':' + (database.port || '5432') + database.pathname);
const call = async (path, token, body) => {
  const res = await fetch(origin + '/api/v1/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {origin, authorization: 'Bearer ' + token, 'content-type': 'application/json'},
    body: JSON.stringify(body),
    redirect: 'error'
  });
  assert.equal(res.status, body === undefined ? 200 : 201, path);
  return res.json();
};
const login = async alias => (await call('auth/login', '', {
  email: alias+'@invite.example', password: process.env['INVITE_'+alias.toUpperCase()+'_PASSWORD']
})).accessToken;
const [member, desk, trainer, manager] = await Promise.all(['member','desk','trainer','manager'].map(login));
const [{id: branchId}] = await call('branches', manager);
const workspace = token => call('workspace?branchId='+branchId, token);
const balance = async () => (await workspace(member)).contracts.map(c => [c.remaining, c.total]);
const qr = await call('check-in/tokens', member, {});
await call('check-in/scan', desk, {branchId, token: qr.token});
assert.deepEqual(await balance(), [[10,10]]);
const [booking] = (await workspace(trainer)).bookings;
const path = 'pt/bookings/'+booking.id;
await call(path+'/trainer-complete', trainer, {});
assert.deepEqual(await balance(), [[10,10]]);
await call(path+'/member-confirm', member, {});
await call(path+'/member-confirm', member, {});
assert.deepEqual(await balance(), [[9,10]]);
assert.deepEqual((await workspace(manager)).commissions.map(c => [c.bookingId, c.amount]), [[booking.id,150000]]);
console.log('QR 10/10 · PT 10/10 · xác nhận hai lần 9/10 · đúng 1 khoản 150.000 VND.');
