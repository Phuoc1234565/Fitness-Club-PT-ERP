import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { demo, validateEnvironment } from '../apps/api/src/config';
import { verify } from '../apps/api/src/offline-adapter';

test('Staging và production khóa seed và giả lập',()=>{
  for (const mode of ['staging','production']) {
    process.env.NODE_ENV=mode;
    process.env.WEB_ORIGIN='https://staging.example.invalid';
    process.env.OFFLINE_SIGNING_KEY='';
    process.env.DEMO_MODE='true';
    assert.throws(validateEnvironment);
    assert.equal(demo(),false);
    const result=spawnSync(process.execPath,['apps/api/dist/prisma/seed.js'],{encoding:'utf8'});
    assert.equal(result.status,1);
    assert.match(result.stderr,/Seed yêu cầu dev\/test/);
    process.env.DEMO_MODE='false';
    for (const key of ['DEMO_PASSWORD','OFFLINE_SIGNING_KEY','TEST_ADMIN_URL','TEST_REDIS_URL']) delete process.env[key];
    validateEnvironment();
    for (const key of ['DEMO_PASSWORD','TEST_ADMIN_URL','TEST_REDIS_URL']){
      process.env[key]='test-only';
      assert.throws(validateEnvironment);
      delete process.env[key];
    }
    assert.throws(()=>verify({},''),{message:'Bạn không có quyền thực hiện thao tác này.'});
    process.env.WEB_ORIGIN='http://staging.example.invalid';
    assert.throws(validateEnvironment);
  }
});
