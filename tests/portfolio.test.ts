import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {call,signIn} from './helpers';
import {Database} from '../apps/api/src/db';
import {localTime} from '../apps/api/src/domain';

test('Nạp lại portfolio giữ nguyên mật khẩu, số buổi, lớp đầy và giao dịch đã ghi',async t=>{
  const db=new Database();
  t.after(()=>db.$disconnect());
  const [mai,coach,huy,manager]=await Promise.all(['member','gymcoach','member2','manager'].map(signIn));
  const branchId=(await call('branches',mai)).data[0].id;
  const workspace=async(token:string)=>(await call('workspace?branchId='+branchId,token)).data;
  const {contracts,classes}=await workspace(mai);
  assert.equal(contracts[0].remaining,10);
  assert.equal(classes[0].bookings.length,1);
  assert.deepEqual((await workspace(huy)).contracts.map((c:{status:string})=>c.status).sort(),['ACTIVE','EXPIRED']);
  const start=localTime(new Date());
  start.setUTCDate(start.getUTCDate()+1);
  start.setUTCHours(3,0,0,0); // 10:00 tomorrow in Vietnam.
  const trainerId=(await call('me',coach)).data.id;
  const booking=await call('pt/bookings',mai,{branchId,trainerId,contractId:contracts[0].id,start:start.toISOString()});
  assert.equal(booking.status,201);
  assert.equal((await call('pt/bookings/'+booking.data.id+'/demo-complete',coach,{})).status,201);
  assert.equal((await call('pt/bookings/'+booking.data.id+'/member-confirm',mai,{})).status,201);
  const month=localTime(new Date());
  month.setUTCDate(1);
  month.setUTCMonth(month.getUTCMonth()-1);
  const period=await call('finance/settlements',manager,{branchId,month:month.toISOString().slice(0,7)});
  assert.equal(period.data.lines.length,1);
  assert.equal(Number(period.data.lines[0].amount),1500);
  const snapshot=()=>Promise.all([
    db.payment.findMany({orderBy:{id:'asc'}}),db.membershipContract.findMany({orderBy:{id:'asc'}}),
    db.sessionLedger.findMany(),db.commissionEntry.findMany(),db.saleCommission.findMany({orderBy:{id:'asc'}}),
    db.classSession.findMany({orderBy:{id:'asc'}}),db.classBooking.findMany(),db.auditLog.findMany({orderBy:{id:'asc'}}),
    db.bodyMeasurement.findMany(),db.trainerAssignment.findMany(),db.user.findMany({select:{id:true,passwordHash:true},orderBy:{id:'asc'}})
  ]);
  const before=await snapshot();
  const result=spawnSync(process.execPath,['apps/api/dist/prisma/seed.js','--portfolio'],{
    env:{...process.env,DEMO_PASSWORD:randomBytes(20).toString('hex')},encoding:'utf8'
  });
  assert.equal(result.status,0,result.stderr);
  const after=await snapshot();
  assert.ok(JSON.stringify(after)===JSON.stringify(before),'Dữ liệu thay đổi sau khi nạp lại.');
  assert.equal((await workspace(await signIn('member'))).contracts[0].remaining,9);
});
