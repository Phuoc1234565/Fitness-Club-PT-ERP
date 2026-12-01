import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {call,signIn} from './helpers';
test('Giao dịch đồng thời cho hợp đồng, QR, lớp nhóm và PT',async t=>{
  const db=new pg.Client({connectionString:process.env.DATABASE_URL});await db.connect();t.after(()=>db.end());
  const [sales,admin,trainer,mai,huy]=await Promise.all(['sales','admin','trainer','member','member2'].map(signIn));
  const branches=(await call('branches',admin)).data as {id:string;name:string}[];
  const branchId=branches.find(b=>b.name==='Thủ Dầu Một')!.id;
  const other=branches.find(b=>b.id!==branchId)!.id;
  const workspace=async (token:string)=>(await call('workspace?branchId='+branchId,token)).data;
  const info=await workspace(sales);
  const plan=info.plans.find((p:{kind:string})=>p.kind==='PT');
  const contractIds:string[]=[];
  for(const who of [mai,huy]){
    const memberId=(await call('me',who)).data.profile.id;
    const sale=await call('contracts',sales,{memberId,branchId,planId:plan.id});
    assert.equal(sale.status,201);contractIds.push(sale.data.id);
    const payments=await Promise.all([1,2].map(()=>call('contracts/'+sale.data.id+'/payments',sales,{})));
    assert.equal(payments[0].data.id,payments[1].data.id);assert.equal(payments[0].data.amount,plan.price);
  }
  await t.test('QR hết hạn, sai cơ sở, quét song song chỉ vào cửa một lần',async()=>{
    const issue=async()=>(await call('check-in/tokens',mai,{})).data.token;
    const expired=await issue();
    const old=await db.query('UPDATE "CheckInToken" SET "expiresAt"=now() - interval \'5 seconds\' WHERE "memberId"=$1 RETURNING "expiresAt"',[(await call('me',mai)).data.profile.id]);
    assert.equal(old.rowCount,1);
    const rejected=await call('check-in/scan',sales,{branchId,token:expired});
    assert.equal(rejected.data.code,'EXPIRED_QR',JSON.stringify({status:rejected.status,result:rejected.data,expires:old.rows[0].expiresAt,now:new Date()}));
    const token=await issue();
    assert.equal((await call('check-in/scan',admin,{branchId:other,token})).data.code,'NO_ACCESS');
    assert.equal((await call('check-in/scan',sales,{branchId:other,token})).status,403);
    const scans=await Promise.all([1,2].map(()=>call('check-in/scan',sales,{branchId,token})));
    assert.deepEqual(scans.map(r=>r.status).sort(),[201,409]);
    assert.equal((await workspace(mai)).contracts[0].remaining,10);
  });
  await t.test('Hai hội viên tranh chỗ Yoga cuối',async()=>{
    const results=await Promise.all([mai,huy].map(token=>call('classes/'+info.classes[0].id+'/bookings',token,{})));
    assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);assert.equal(results.find(r=>r.status===409)?.data.code,'CLASS_FULL');
  });
  await t.test('Trùng giờ PT, giờ liền kề và xác nhận đồng thời',async()=>{
    const day=new Date();day.setUTCDate(day.getUTCDate()+1);day.setUTCHours(3,0,0,0);
    const book=(token:string,contractId:string,time:Date)=>call('pt/bookings',token,{branchId,trainerId:info.trainers[0].id,contractId,start:time.toISOString()});
    const people=[mai,huy];
    const bookings=await Promise.all(people.map((p,i)=>book(p,contractIds[i],day)));
    assert.deepEqual(bookings.map(b=>b.status).sort(),[201,409]);
    const winner=bookings.findIndex(b=>b.status===201),id=bookings[winner].data.id;
    assert.equal(bookings[winner].data.startsAt,day.toISOString());
    assert.equal((await book(people[1-winner],contractIds[1-winner],new Date(+day+3600000))).status,201);
    const before=(await workspace(people[winner])).contracts[0];
    assert.deepEqual([before.remaining,before.held,before.available],[10,1,9]);
    assert.equal((await call('pt/bookings/'+id+'/trainer-complete',trainer,{})).status,409);
    assert.equal((await call('pt/bookings/'+id+'/demo-complete',trainer,{})).status,201);
    assert.equal((await call('pt/bookings/'+id+'/member-confirm',people[1-winner],{})).status,404);
    const results=await Promise.all([1,2].map(()=>call('pt/bookings/'+id+'/member-confirm',people[winner],{})));
    assert.ok(results.every(r=>r.status===201));
    assert.equal((await workspace(people[winner])).contracts[0].remaining,9);
    assert.equal((await workspace(trainer)).commissions.length,1);
    assert.equal((await db.query('SELECT delta FROM "SessionLedger" WHERE "bookingId"=$1',[id])).rows[0].delta,-1);
  });
});
