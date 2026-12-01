import test from 'node:test';
import assert from 'node:assert/strict';
import {call,signIn} from './helpers';

test('Gói Sinh viên 200.000 đồng cho phép vào tự tập khi chưa có lịch',async()=>{
  const sales=await signIn('sales');
  const user=await signIn('member');
  const {id:memberId,branchId}=(await call('me',user)).data.profile;
  const workspace=async()=>(await call('workspace?branchId='+branchId,user)).data;
  const before=await workspace();
  assert.equal(before.contracts.length,0);
  const plan=before.plans.find((p:{name:string})=>p.name==='Sinh viên');
  assert.deepEqual([plan.kind,plan.months,plan.price,plan.sessions],['TERM',1,200000,0]);
  const contract=await call('contracts',sales,{memberId,branchId,planId:plan.id});
  assert.equal(contract.status,201);
  assert.equal((await call('contracts/'+contract.data.id+'/payments',sales,{})).data.amount,200000);
  const qr=await call('check-in/tokens',user,{});
  const visit=await call('check-in/scan',sales,{branchId,token:qr.data.token});
  assert.equal(visit.data.accepted,true);
  const after=await workspace();
  assert.equal(after.contracts.length,1);
  assert.equal(after.bookings.length,0);
  assert.ok(after.classes.every((c:{bookings:unknown[]})=>!c.bookings.length));
});
