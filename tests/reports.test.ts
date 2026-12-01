import test from 'node:test';
import assert from 'node:assert/strict';
import {call,signIn} from './helpers';

test('Báo cáo tổng hợp theo ngày Việt Nam và phạm vi cơ sở',async()=>{
  const [manager,sales,member,admin]=await Promise.all(['manager','sales','member','admin'].map(signIn));
  const {id:memberId,branchId}=(await call('me',member)).data.profile;
  const alt=(await call('branches',admin)).data.find((b:{id:string})=>b.id!==branchId).id;
  const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const query=(branch:string)=>'reports/branch?branchId='+branch+'&from='+day+'&to='+day;
  assert.equal((await call(query(alt),manager)).status,404);
  assert.equal((await call(query(branchId),sales)).status,404);
  const before=await call(query(branchId),manager);
  assert.equal(before.status,200);assert.equal(before.data.collectedVnd,'0');
  const plans=(await call('workspace?branchId='+branchId,sales)).data.plans;
  const plan=plans.find((p:{name:string})=>p.name==='Sinh viên');
  const c=await call('contracts',sales,{branchId,memberId,planId:plan.id});
  assert.equal((await call('contracts/'+c.data.id+'/payments',sales,{})).status,201);
  const qr=await call('check-in/tokens',member,{});
  assert.equal((await call('check-in/scan',sales,{branchId,token:qr.data.token})).status,201);
  const after=await call(query(branchId),manager);
  assert.equal(after.status,200);assert.equal(after.data.collectedVnd,'200000');
  assert.equal(after.data.activeMembers,1);assert.equal(after.data.visits,1);
  assert.equal(after.data.perHour.reduce((total:number,h:{count:number})=>total+h.count,0),1);
  assert.equal(JSON.stringify(after.data).includes('Mai Nguyễn'),false);
});
