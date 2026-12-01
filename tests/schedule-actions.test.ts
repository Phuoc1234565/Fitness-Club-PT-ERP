import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {call,signIn} from './helpers';

test('Hàng chờ FIFO, nhận suất, đổi và hủy lịch', async t=>{
  const db=new pg.Client({connectionString:process.env.DATABASE_URL});
  await db.connect();t.after(()=>db.end());
  const [sales,manager,mai,huy]=await Promise.all(['sales','manager','member','member2'].map(signIn));
  const branchId=(await call('branches',sales)).data[0].id;
  const info=(await call('workspace?branchId='+branchId,sales)).data;
  const classId=info.classes[0].id, trainerId=info.trainers[0].id;
  const third=randomUUID();
  await db.query('INSERT INTO "User" (id,email,name,"passwordHash","updatedAt") SELECT $1,$2,$3,"passwordHash",now() FROM "User" WHERE email=$4',[third,'queue3@club.example','Hội viên thử hàng chờ','member@club.example']);
  await db.query('INSERT INTO "RoleAssignment" (id,"userId","branchId",role,"updatedAt") VALUES ($1,$2,$3,\'MEMBER\',now())',[randomUUID(),third,branchId]);
  await db.query('INSERT INTO "MemberProfile" (id,"userId","branchId","updatedAt") VALUES ($1,$2,$3,now())',[randomUUID(),third,branchId]);
  const extra=await signIn('queue3');
  const contracts:string[]=[];
  for (const who of [mai,huy,extra]){
    const memberId=(await call('me',who)).data.profile.id;
    const planId=info.plans.find((p:{kind:string})=>p.kind==='PT').id;
    const sale=await call('contracts',sales,{memberId,branchId,planId});
    assert.equal(sale.status,201);contracts.push(sale.data.id);
    assert.equal((await call('contracts/'+sale.data.id+'/payments',sales,{})).status,201);
  }
  const change=(token:string,action:string,body:Record<string,unknown>={})=>call('classes/'+classId+'/action',token,{action,...body});
  const status=async()=> (await db.query('SELECT status FROM "ClassBooking" WHERE "classId"=$1 ORDER BY "queuedAt",id',[classId])).rows.map(row=>row.status);
  await t.test('Hủy trả chỗ cho người đầu hàng, người mới không chen ngang',async()=>{
    assert.equal((await call('classes/'+classId+'/bookings',mai,{})).status,201);
    const joins=await Promise.all([change(huy,'join'),change(huy,'join')]);
    assert.deepEqual(joins.map(r=>r.status).sort(),[201,409]);
    assert.equal((await change(extra,'join')).status,201);
    assert.equal((await change(mai,'cancel')).status,201);
    assert.deepEqual(await status(),['OFFERED','WAITING','CANCELLED']);
    assert.equal((await call('classes/'+classId+'/bookings',mai,{})).status,409);
    const claims=await Promise.all([change(huy,'claim'),change(huy,'claim')]);
    assert.deepEqual(claims.map(r=>r.status).sort(),[201,409]);
    assert.equal((await change(huy,'cancel')).status,201);
    assert.equal((await change(extra,'claim')).status,201);
    assert.equal((await change(extra,'cancel')).status,201);
  });
  await t.test('Suất mời hết hạn chuyển đúng người kế tiếp và vẫn giữ chỗ',async()=>{
    assert.equal((await change(mai,'book')).status,201);
    assert.equal((await change(huy,'join')).status,201);
    assert.equal((await change(extra,'join')).status,201);
    assert.equal((await change(mai,'cancel')).status,201);
    const before=await db.query('SELECT "offerUntil" FROM "ClassBooking" WHERE "classId"=$1 AND status=\'OFFERED\'',[classId]);
    const remaining=+before.rows[0].offerUntil-Date.now();
    assert.ok(remaining>580000 && remaining<=600000);
    await db.query('UPDATE "ClassBooking" SET "offerUntil"=now()-interval \'1 second\' WHERE "classId"=$1 AND status=\'OFFERED\'',[classId]);
    assert.equal((await change(huy,'claim')).status,409);
    assert.equal((await change(mai,'book')).status,409);
    assert.equal((await change(extra,'claim')).status,201);
    const byMember=await db.query(`SELECT u.email,b.status FROM "ClassBooking" b
      JOIN "MemberProfile" m ON m.id=b."memberId" JOIN "User" u ON u.id=m."userId" WHERE b."classId"=$1`,[classId]);
    assert.deepEqual(Object.fromEntries(byMember.rows.map(r=>[r.email,r.status])),{
      'member@club.example':'CANCELLED','member2@club.example':'EXPIRED','queue3@club.example':'BOOKED'
    });
    assert.equal((await change(extra,'cancel')).status,201);
  });

  await t.test('Hết hạn giữ chỗ và bỏ qua người mất quyền',async()=>{
    assert.equal((await call('classes/'+classId+'/bookings',mai,{})).status,201);
    assert.equal((await change(huy,'join')).status,201);
    assert.equal((await change(extra,'join')).status,201);
    await db.query('UPDATE "MembershipContract" SET status=\'CANCELLED\' WHERE id=$1',[contracts[1]]);
    assert.equal((await change(mai,'cancel')).status,201);
    assert.equal((await status()).includes('SKIPPED'),true);
    await db.query('UPDATE "ClassBooking" SET "offerUntil"=now()-interval \'1 second\' WHERE "classId"=$1 AND status=\'OFFERED\'',[classId]);
    const [claim,book]=await Promise.all([change(extra,'claim'),call('classes/'+classId+'/bookings',mai,{})]);
    assert.equal(claim.status,409);assert.equal(book.status,201);
    assert.equal((await status()).filter(s=>s==='BOOKED').length,1);
  });
  await t.test('Đổi PT thất bại giữ nguyên lịch cũ, hủy và vắng mặt không trừ buổi',async()=>{
    const start=new Date();start.setUTCDate(start.getUTCDate()+1);start.setUTCHours(1,0,0,0);
    const pt=await call('pt/bookings',mai,{contractId:contracts[0],trainerId,branchId,start:start.toISOString()});
    assert.equal(pt.status,201);const path='pt/bookings/'+pt.data.id+'/action';
    const blocked=new Date(start);blocked.setUTCHours(17);
    assert.equal((await call(path,mai,{action:'move',start:blocked.toISOString()})).status,409);
    const unchanged=await db.query('SELECT "startsAt",status FROM "PtBooking" WHERE id=$1',[pt.data.id]);
    assert.equal(unchanged.rows[0].startsAt.toISOString(),start.toISOString());assert.equal(unchanged.rows[0].status,'BOOKED');
    assert.equal((await call(path,sales,{action:'cancel',reason:'Test'})).status,403);
    assert.equal((await call(path,manager,{action:'cancel'})).status,409);
    assert.equal((await call(path,manager,{action:'no-show',reason:'Test'})).status,409);
    start.setUTCHours(2);assert.equal((await call(path,mai,{action:'move',start:start.toISOString()})).status,201);
    await db.query('UPDATE "PtBooking" SET "startsAt"=now()-interval \'2 hours\',"endsAt"=now()-interval \'1 hour\' WHERE id=$1',[pt.data.id]);
    assert.equal((await call(path,manager,{action:'no-show',reason:'Không đến'})).status,201);
    assert.equal((await db.query('SELECT remaining FROM "MembershipContract" WHERE id=$1',[contracts[0]])).rows[0].remaining,10);
    assert.equal((await db.query('SELECT id FROM "CommissionEntry" WHERE "bookingId"=$1',[pt.data.id])).rowCount,0);
  });
});
