import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import pg from 'pg';
import { signature, type Notice } from '../apps/api/src/offline-adapter';
import { call, signIn } from './helpers';

test('Nâng schema GĐ4 đã có sổ thu và hoàn lên GĐ5',async t=>{
  const sales=await signIn('sales'),manager=await signIn('manager');
  const branchId=(await call('branches',sales)).data[0].id;
  const workspace=(await call('workspace?branchId='+branchId,sales)).data;
  const sale=await call('contracts',sales,{branchId,memberId:workspace.members[0].id,planId:workspace.plans[0].id});
  assert.equal((await call('contracts/'+sale.data.id+'/payments',sales,{})).status,201);
  assert.equal((await call('finance/refunds/'+sale.data.id,manager,{reason:'Kiểm tra nâng cấp'})).status,201);
  const db=new pg.Client({connectionString:process.env.DATABASE_URL});
  await db.connect();t.after(()=>db.end());
  await db.query('CREATE SCHEMA upgrade_test');
  await db.query('SET search_path=upgrade_test');
  const root='apps/api/prisma/migrations/';
  const migration='202612020007_offline_payment_requests';
  const before=(await readdir(root)).filter(name=>/^\d/.test(name) && name<migration).sort();
  for (const name of before) await db.query(await readFile(root+name+'/migration.sql','utf8'));
  await db.query('BEGIN');
  try {
    const tables=['Branch','User','MemberProfile','Plan','MembershipContract','Payment','PaymentRefund','SaleCommission'];
    for (const table of tables) await db.query(`INSERT INTO "${table}" SELECT (jsonb_populate_record(NULL::"${table}",to_jsonb(p))).* FROM public."${table}" p`);
    await db.query(await readFile(root+migration+'/migration.sql','utf8'));
    for (const table of tables) {
      const current=`SELECT to_jsonb(t) FROM "${table}" t`;
      const source=`SELECT to_jsonb(t) FROM public."${table}" t`;
      const rows=await db.query(current+' EXCEPT ALL '+source);
      const lost=await db.query(source+' EXCEPT ALL '+current);
      assert.equal(rows.rowCount,0,table);assert.equal(lost.rowCount,0,table);
    }
  } finally {await db.query('ROLLBACK')}
});

test('Thông báo offline được xác minh và chỉ kích hoạt một lần',async t=>{
  const db=new pg.Client({connectionString:process.env.DATABASE_URL});
  await db.connect(); t.after(()=>db.end());
  const [sales,member]=await Promise.all(['sales','member'].map(signIn));
  const {branchId,id:memberId}=(await call('me',member)).data.profile;
  const catalog=(await call('public/catalog')).data;
  const branch=catalog.branches.find((b:{id:string})=>b.id===branchId);
  const plan=branch.plans.find((p:{kind:string})=>p.kind==='DAY');
  const contract=(await call('contracts',sales,{branchId,memberId,planId:plan.id})).data;
  const create=()=>call('contracts/'+contract.id+'/payment-requests',sales,{amount:1});
  const [a,b]=await Promise.all([create(),create()]);
  assert.equal(a.data.id,b.data.id);assert.equal(a.data.amount,plan.price);
  const path='payment-requests/'+a.data.id;
  assert.equal((await call(path,member)).status,404);
  assert.equal((await call(path+'?state=PAID',sales)).data.state,'PENDING');
  const request=(await db.query('SELECT * FROM "PaymentRequest" WHERE id=$1',[a.data.id])).rows[0];
  const valid:Notice={eventId:randomUUID(),transactionId:request.transactionId,requestId:request.id,amount:request.amount,
    contractId:contract.id,currency:'VND',outcome:'PAID'};
  async function send(n:Notice,key=signature(n)) {
    return fetch('http://127.0.0.1:'+process.env.PORT+'/api/v1/offline/notifications',{method:'POST',
      headers:{'content-type':'application/json','x-offline-signature':key},body:JSON.stringify(n)});
  }
  assert.equal((await send(valid,'0'.repeat(64))).status,403);
  for(const change of [{amount:1},{currency:'USD'},{contractId:randomUUID()},{transactionId:randomUUID()}]){
    assert.equal((await send({...valid,...change})).status,409);
  }
  const readContract=async()=>(await db.query('SELECT * FROM "MembershipContract" WHERE id=$1',[contract.id])).rows[0];
  assert.equal((await readContract()).status,'PENDING_PAYMENT');
  for (const response of await Promise.all([send(valid),send(valid),send({...valid,eventId:randomUUID()})])) {
    assert.equal(response.status,201);
    assert.equal((await response.json()).state,'PAID');
  }
  assert.equal((await (await send({...valid,eventId:randomUUID(),outcome:'FAILED'})).json()).state,'PAID');
  const saved=await readContract();
  assert.equal(saved.status,'ACTIVE');assert.equal(+saved.endsAt-+saved.startsAt,86_400_000);
  const payments=await db.query('SELECT * FROM "Payment" WHERE "contractId"=$1',[contract.id]);
  assert.equal(payments.rowCount,1);assert.equal(payments.rows[0].amount,plan.price);
  assert.equal((await db.query('SELECT id FROM "SaleCommission" WHERE "paymentId"=$1',[payments.rows[0].id])).rowCount,1);
  assert.equal((await db.query('SELECT id FROM "AuditLog" WHERE "resourceId"=$1 AND action=$2',[contract.id,'PAYMENT_OFFLINE'])).rowCount,1);
  assert.equal((await create()).status,409);
  const another=(await call('contracts',sales,{branchId,memberId,planId:plan.id})).data;
  const retry=()=>call('contracts/'+another.id+'/payment-requests',sales,{});
  const first=(await retry()).data;
  await db.query('UPDATE "PaymentRequest" SET "expiresAt"=now() WHERE id=$1',[first.id]);
  assert.equal((await call('payment-requests/'+first.id,sales)).data.state,'EXPIRED');
  const next=(await retry()).data;
  assert.notEqual(next.id,first.id);
  const simulate=(id:string)=>call('payment-requests/'+id+'/simulate',sales,{outcome:'PAID'});
  assert.equal((await simulate(first.id)).data.state,'EXPIRED');
  assert.equal((await db.query('SELECT status FROM "MembershipContract" WHERE id=$1',[another.id])).rows[0].status,'PENDING_PAYMENT');
  await Promise.all([simulate(next.id),call('contracts/'+another.id+'/payments',sales,{})]);
  const receipt=await db.query('SELECT id,provider FROM "Payment" WHERE "contractId"=$1',[another.id]);
  assert.equal(receipt.rowCount,1);
  assert.equal((await db.query('SELECT id FROM "SaleCommission" WHERE "paymentId"=$1',[receipt.rows[0].id])).rowCount,1);
  assert.equal((await call('payment-requests/'+next.id,sales)).data.state,receipt.rows[0].provider==='DEMO'?'FAILED':'PAID');
});
