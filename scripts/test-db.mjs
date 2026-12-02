import 'dotenv/config';
import {randomUUID, randomBytes} from 'node:crypto';
import {spawn, spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {readdirSync} from 'node:fs';
import net from 'node:net';
import {fileURLToPath} from 'node:url';
import pg from 'pg';

const mode=process.argv[2];
const suite=process.argv[3];
if (!suite && ['integration','e2e'].includes(mode)) {
  const suffix=mode==='integration'?'.test.ts':'.spec.ts';
  const suites=readdirSync('tests').filter(n=>n.endsWith(suffix) && n!=='domain.test.ts').sort();
  const build=spawnSync(process.execPath,['node_modules/typescript/bin/tsc','-p','apps/api'],{stdio:'inherit'});
  if(build.status!==0)process.exit(build.status ?? 1);
  for (const file of suites) {
    const child=spawn(process.execPath,[fileURLToPath(import.meta.url),mode,file,'--compiled'],{stdio:'inherit'});
    const code=await new Promise((resolve,reject)=>{child.once('exit',resolve);child.once('error',reject)});
    if(code!==0)process.exit(code ?? 1);
  }
  process.exit(0);
}
if(!['integration','e2e'].includes(mode)) throw new Error('Chọn integration hoặc e2e.');
if(!process.env.TEST_ADMIN_URL) throw new Error('Cần TEST_ADMIN_URL trỏ tới PostgreSQL test có quyền tạo DB.');
const adminUrl=new URL(process.env.TEST_ADMIN_URL);
const name='fitness_test_'+randomUUID().replaceAll('-','');
const url=new URL(adminUrl);url.pathname='/'+name;
async function freePort() {
  const server=net.createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port;
}
const apiPort=await freePort(),webPort=await freePort();
const env={...process.env,NODE_ENV:'test',DEMO_MODE:'true',DEMO_PASSWORD:randomBytes(18).toString('hex'),
  DATABASE_URL:url.href,PORT:String(apiPort),WEB_ORIGIN:'http://127.0.0.1:'+webPort};
delete env.TEST_ADMIN_URL;
env.REDIS_URL=process.env.TEST_REDIS_URL || '';
env.OFFLINE_SIGNING_KEY=randomBytes(32).toString('hex');
const admin=new pg.Client({connectionString:adminUrl.href});
const servers=[];
function start(args,cwd='.') {
  const child=spawn(process.execPath,args,{cwd,env,stdio:'inherit'});
  const done=new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>resolve(code))});
  return {child,done};
}
async function run(args) {
  const {done}=start(args);
  if(await done!==0)throw new Error('Bước kiểm thử thất bại: '+args[0]);
}
async function serve(args,target,cwd) {
  const server=start(args,cwd);servers.push(server);
  const deadline=Date.now()+60_000;
  while(Date.now()<deadline){
    if(server.child.exitCode!==null)break;
    try{const r=await fetch(target);if(r.ok || r.status===401)return;}catch{/* server đang khởi động */}
    await delay(150);
  }
  throw new Error('Máy chủ test không sẵn sàng.');
}
let created=false;
try{
  await admin.connect();
  await admin.query('CREATE DATABASE '+name);created=true;
  if(process.argv[4]!=='--compiled')await run(['node_modules/typescript/bin/tsc','-p','apps/api']);
  await run(['node_modules/prisma/build/index.js','migrate','deploy']);
  const portfolio=['portfolio.test.ts','calendar.spec.ts'].includes(suite);
  await run(['apps/api/dist/prisma/seed.js',...(portfolio?['--portfolio']:[])]);
  await serve(['apps/api/dist/src/main.js'],'http://127.0.0.1:'+apiPort+'/api/v1/me','.');
  if(mode==='integration'){
    await run(['--import','tsx','--test','tests/'+suite]);
  }else{
    await serve(['../../node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(webPort),'--strictPort'],env.WEB_ORIGIN,'apps/web');
    await run(['node_modules/@playwright/test/cli.js','test',suite]);
  }
}finally{
  for(const s of servers)s.child.kill();
  await Promise.allSettled(servers.map(s=>s.done));
  if(created)await admin.query('DROP DATABASE '+name+' WITH (FORCE)');
  await admin.end();
}
