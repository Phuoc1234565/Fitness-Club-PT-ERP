import test from 'node:test';
import assert from 'node:assert/strict';
import {call,signIn} from './helpers';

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
