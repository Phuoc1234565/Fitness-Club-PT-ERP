import test from 'node:test';
import assert from 'node:assert/strict';
import { effectiveStatus, expiry, trainerFee } from '../apps/api/src/domain';
test('Hạn tháng giữ giờ Việt Nam và chặn ngày vượt cuối tháng',()=>{
  assert.equal(expiry(new Date('2024-01-31T18:00:00+07:00'),1).toISOString(),'2024-02-29T11:00:00.000Z');
  assert.equal(expiry(new Date('2025-01-31T00:05:00+07:00'),1).toISOString(),'2025-02-27T17:05:00.000Z');
});
test('Hết hiệu lực đúng tại biên kết thúc',()=>{
  const endsAt=new Date();assert.equal(effectiveStatus({status:'ACTIVE',endsAt},endsAt),'EXPIRED');
  assert.equal(effectiveStatus({status:'ACTIVE',endsAt},new Date(+endsAt-1)),'ACTIVE');
});
test('Công PT dùng số nguyên VND không âm',()=>{
  assert.equal(trainerFee(150000),150000);assert.throws(()=>trainerFee(-1));assert.throws(()=>trainerFee(3.5));
});
