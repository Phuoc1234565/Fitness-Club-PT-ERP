import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {call,signIn} from './helpers';

test('Bảo lưu và chuyển nhượng bảo toàn quyền và giao dịch',async t=>{
  const db=new pg.Client({connectionString:process.env.DATABASE_URL});
  await db.connect();
  t.after(()=>db.end());
  const [sales,manager,mai,huy]=await Promise.all(['sales','manager','member','member2'].map(signIn));
  const branchId=(await call('branches',sales)).data[0].id;
  const workspace=async(token:string)=>(await call('workspace?branchId='+branchId,token)).data;
  const initial=await workspace(sales);
  const owner=(await call('me',mai)).data.profile.id;
  async function sell(planId:string){
    const sale=await call('contracts',sales,{branchId,memberId:owner,planId});
    assert.equal(sale.status,201);
    assert.equal((await call('contracts/'+sale.data.id+'/payments',sales,{})).status,201);
    return sale.data.id as string;
  }
  async function scan(actor:string){
    const qr=await call('check-in/tokens',actor,{});
    return call('check-in/scan',sales,{branchId,token:qr.data.token});
  }
  function approve(id:string,actor=manager){
    return call('changes/'+id+'/decision',actor,{approve:true,reason:'Đồng ý theo chính sách'});
  }
  const student=initial.plans.find((p:{name:string})=>p.name==='Sinh viên');
  assert.equal(student.price,200000);
  const id=await sell(student.id);
  assert.equal((await scan(mai)).status,201);
  const before=(await workspace(mai)).contracts[0];
  const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const body={kind:'FREEZE',contractId:id,start:today,end:today,reason:'Nghỉ một ngày'};
  const request=await call('changes',mai,body);
  assert.equal(request.status,201);
  assert.equal((await call('changes',mai,body)).status,409);
  assert.equal((await approve(request.data.id,sales)).status,403);
  const decisions=await Promise.all([approve(request.data.id),approve(request.data.id)]);
  assert.deepEqual(decisions.map(r=>r.status).sort(),[201,409]);
  const frozen=(await workspace(mai)).contracts[0];
  assert.equal(frozen.status,'FROZEN');
  assert.equal(Date.parse(frozen.endsAt)-Date.parse(before.endsAt),86400000);
  assert.equal((await scan(mai)).data.code,'NO_ACCESS');
  const pt=await sell(initial.plans.find((p:{kind:string})=>p.kind==='PT').id);
  assert.equal((await scan(mai)).status,201);
  const transfer={kind:'TRANSFER',contractId:pt,recipientEmail:'member2@club.example',reason:'Nhượng lại cho Huy'};
  const r=await call('changes',mai,transfer);assert.equal(r.status,201);
  assert.equal((await call('changes',mai,transfer)).status,409);
  assert.equal((await approve(r.data.id)).status,409);
  assert.equal((await call('changes/'+r.data.id+'/accept',mai,{})).status,404);
  assert.equal((await call('changes/'+r.data.id+'/accept',huy,{})).status,201);
  const handed=await Promise.all([approve(r.data.id),approve(r.data.id)]);
  assert.deepEqual(handed.map(x=>x.status).sort(),[201,409]);
  const old=(await workspace(mai)).contracts.find((c:{id:string})=>c.id===pt);
  const next=(await workspace(huy)).contracts[0];
  assert.equal(old.remaining,0);assert.equal(old.status,'TRANSFERRED');
  assert.deepEqual([next.remaining,next.total,next.endsAt],[10,10,old.endsAt]);
  assert.equal((await scan(mai)).data.code,'NO_ACCESS');
  assert.equal((await scan(huy)).status,201);
  const payments=await db.query('SELECT "contractId" FROM "Payment" WHERE "contractId"=ANY($1::text[])',[[pt,next.id]]);
  assert.deepEqual(payments.rows,[{contractId:pt}]);
  assert.equal((await db.query('SELECT count(*)::int n FROM "CommissionEntry"')).rows[0].n,0);
});
