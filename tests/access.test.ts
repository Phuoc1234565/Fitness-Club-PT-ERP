import test from 'node:test';
import assert from 'node:assert/strict';
import {call,signIn} from './helpers';
import {Database} from '../apps/api/src/db';
import {randomUUID} from 'node:crypto';

test('Năm vai trò, giới hạn cơ sở và dữ liệu cá nhân',async()=>{
  assert.equal((await call('branches')).status,401);
  const admin=await signIn('admin'), branches=(await call('branches',admin)).data as {id:string;name:string}[];
  assert.equal(branches.length,2);
  const remote=branches.find(b=>b.name==='Quận 1')!.id;
  for(const [alias,role] of [['manager','BRANCH_MANAGER'],['sales','SALES'],['trainer','TRAINER'],['member','MEMBER']]){
    const token=await signIn(alias);
    assert.equal((await call('me',token)).data.roles[0].role,role);
    assert.equal((await call('workspace?branchId='+remote,token)).status,403);
    const allowed=(await call('branches',token)).data;
    assert.equal(allowed.length,1);
    const info=await call('workspace?branchId='+allowed[0].id,token);
    assert.equal(info.status,200);if(role==='MEMBER'||role==='TRAINER')assert.equal(info.data.members.length,0);
  }
});

test('Cấp vai trò hội viên qua quầy và kiểm thay đổi quyền nhân viên theo cơ sở',async t=>{
  const db=new Database();
  t.after(()=>db.$disconnect());
  const [admin,sales,trainer]=await Promise.all(['admin','sales','trainer'].map(signIn));
  const actor=(await call('me',sales)).data;
  const branchId=actor.roles[0].branchId;
  const remote=(await call('branches',admin)).data.find((b:{id:string})=>b.id!==branchId).id;
  const input={branchId,name:'Hội viên thử',email:randomUUID()+'@club.example',password:randomUUID()};
  assert.equal((await call('members',trainer,input)).status,403);
  assert.equal((await call('members',sales,{...input,branchId:remote})).status,403);
  const created=await call('members',sales,input);
  assert.equal(created.status,201);
  const grant=await db.auditLog.findFirstOrThrow({where:{action:'ROLE_GRANTED',requestId:created.headers.get('x-request-id')!}});
  assert.deepEqual([grant.actorId,grant.branchId,grant.reason,grant.outcome],[actor.id,branchId,'MEMBER','success']);
  // The operator changes a fixture assignment. The same signed-in employee is rechecked by Nest.
  const role=await db.roleAssignment.findFirstOrThrow({where:{userId:actor.id,branchId,role:'SALES'}});
  await db.roleAssignment.update({where:{id:role.id},data:{role:'TRAINER'}});
  assert.equal((await call('members',sales,input)).status,403);
  const removed=await db.auditLog.findFirstOrThrow({where:{action:'ROLE_REMOVED',resourceId:actor.id,reason:'SALES'}});
  assert.ok(removed.requestId);
  const changed=await db.auditLog.findFirstOrThrow({where:{action:'ROLE_GRANTED',requestId:removed.requestId}});
  assert.deepEqual([changed.reason,changed.outcome,changed.branchId],['TRAINER','success',branchId]);
});
