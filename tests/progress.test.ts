import test from 'node:test';
import assert from 'node:assert/strict';
import {call,signIn} from './helpers';

test('InBody và giáo án chỉ chủ hồ sơ và PT được phân công mới đọc được',async()=>{
  const [manager,sales,admin,member,other,trainer]=await Promise.all(['manager','sales','admin','member','member2','trainer'].map(signIn));
  const p=(await call('me',member)).data.profile;
  const trainerId=(await call('me',trainer)).data.id;
  const params='?branchId='+p.branchId+'&memberId='+p.id;
  const scope={branchId:p.branchId,memberId:p.id};
  const assignment={...scope,trainerId,enabled:true};
  assert.equal((await call('progress/roster?branchId='+p.branchId,sales)).status,403);
  assert.equal((await call('progress/assignments',sales,assignment)).status,403);
  assert.equal((await call('progress'+params,trainer)).status,403);
  assert.equal((await call('progress/assignments',manager,assignment)).status,201);
  assert.equal((await call('progress/measurements',trainer,{...scope,measuredAt:'2026-11-30',weightKg:65.4,fatPercent:21})).status,201);
  assert.equal((await call('progress/workouts',trainer,{...scope,title:'Giáo án buổi đầu',exercises:[{name:'Goblet squat',sets:3,reps:10,loadKg:8}]})).status,201);
  const read=await call('progress'+params,member);
  assert.equal(read.status,200);
  assert.equal(read.data.measurements[0].weightKg,65.4);
  assert.equal(read.data.workouts[0].exercises[0].name,'Goblet squat');
  assert.equal((await call('progress'+params,trainer)).status,200);
  for(const who of [manager,sales,admin,other])assert.equal((await call('progress'+params,who)).status,403);
  assert.equal((await call('progress/assignments',manager,{...assignment,enabled:false})).status,201);
  assert.equal((await call('progress'+params,trainer)).status,403);
  assert.equal((await call('progress'+params,member)).status,200);
});
