import 'dotenv/config';
import {randomUUID, randomBytes} from 'node:crypto';
import {spawn, spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {readdirSync} from 'node:fs';
import net from 'node:net';
import {fileURLToPath} from 'node:url';
import pg from 'pg';
import {testTls} from './test-tls.mjs';
import {restoreFixture} from './test-recovery.mjs';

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
const recovery=mode==='recovery';
if(!['integration','e2e','recovery'].includes(mode)) throw new Error('Chọn integration, e2e hoặc recovery.');
if(!URL.canParse(process.env.TEST_ADMIN_URL)) throw new Error('Cần TEST_ADMIN_URL trỏ tới PostgreSQL test có quyền tạo DB.');
const adminUrl=new URL(process.env.TEST_ADMIN_URL);
if(recovery && (!['postgres:', 'postgresql:'].includes(adminUrl.protocol) || adminUrl.hostname!=='127.0.0.1' || adminUrl.search || adminUrl.pathname!=='/postgres'))
  throw new Error('Cần TEST_ADMIN_URL của cụm test loopback, database quản trị postgres.');
const invited=recovery || ['invites.test.ts','showcase.spec.ts','session-restore.spec.ts'].includes(suite);
const name=(invited?'nhip_gd7_test_':'fitness_test_')+randomUUID().replaceAll('-','');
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
if(invited){
  Object.assign(env,{DEMO_MODE:'false',DEMO_PASSWORD:'',OFFLINE_SIGNING_KEY:'',SERVE_WEB:mode==='e2e'?'true':'false',
    WEB_ORIGIN:'http://127.0.0.1:'+apiPort,SHOWCASE_TARGET:url.hostname+':'+(url.port||'5432')+'/'+name});
  for(const alias of ['MEMBER','GUEST','DESK','TRAINER','MANAGER'])env['INVITE_'+alias+'_PASSWORD']=randomBytes(24).toString('hex');
}
const admin=new pg.Client({connectionString:adminUrl.href});
const servers=[];
function start(args,cwd='.',childEnv=env) {
  const child=spawn(process.execPath,args,{cwd,env:childEnv,stdio:'inherit'});
  const done=new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>resolve(code))});
  return {child,done};
}
async function run(args,cwd='.',childEnv=env) {
  const {done}=start(args,cwd,childEnv);
  if(await done!==0)throw new Error('Bước kiểm thử thất bại: '+args[0]);
}
async function serve(args,target,cwd) {
  const runtime={...env};
  for(const key of Object.keys(runtime))if(key.startsWith('INVITE_') || key==='SHOWCASE_TARGET')delete runtime[key];
  const server=start(args,cwd,runtime);servers.push(server);
  const deadline=Date.now()+60_000;
  while(Date.now()<deadline){
    if(server.child.exitCode!==null)break;
    try{const r=await fetch(target);if(r.ok || r.status===401)return;}catch{/* server đang khởi động */}
    await delay(150);
  }
  throw new Error('Máy chủ test không sẵn sàng.');
}
let created=false;
let tls;
try{
  await admin.connect();
  await admin.query('CREATE DATABASE '+name);created=true;
  const target=new pg.Client({connectionString:url.href});
  await target.connect();
  try{
    if((await target.query('SELECT current_database() AS db')).rows[0].db!==name)throw new Error('Sai DB test.');
    console.log('DB tạm đã xác nhận:',url.hostname,url.port||5432,name);
  }finally{await target.end()}
  if(process.argv[4]!=='--compiled')await run(['node_modules/typescript/bin/tsc','-p','apps/api']);
  if(invited && mode==='e2e'){
    tls=await testTls(apiPort);
    Object.assign(env,{NODE_ENV:'staging',TEST_ADMIN_URL:'',TEST_REDIS_URL:'',REDIS_URL:'',
      WEB_ORIGIN:tls.origin,NODE_EXTRA_CA_CERTS:tls.cert,TEST_LOOPBACK_SPKI:tls.pin});
  }
  if(invited)await run(['apps/api/dist/src/showcase-cli.js','check']);
  await run(['node_modules/prisma/build/index.js','migrate','deploy']);
  const portfolio=['portfolio.test.ts','calendar.spec.ts'].includes(suite);
  if(invited){
    await run(['apps/api/dist/src/showcase-cli.js','provision']);
    if(mode==='e2e')await run(['../../node_modules/vite/bin/vite.js','build'],'apps/web',{...env,NODE_ENV:'production'});
  }else await run(['apps/api/dist/prisma/seed.js',...(portfolio?['--portfolio']:[])]);
  let restored;
  if(recovery){
    restored=await restoreFixture(url,admin);
    env.DATABASE_URL=restored.targetUrl.href;
    env.SHOWCASE_TARGET=restored.targetUrl.hostname+':'+(restored.targetUrl.port||'5432')+restored.targetUrl.pathname;
  }
  await serve(['apps/api/dist/src/main.js'],'http://127.0.0.1:'+apiPort+'/api/v1/me','.');
  if(recovery){
    await run(['scripts/recovery-smoke.mjs']);
    console.log('Phục hồi đến hết smoke nghiệp vụ (ms):',Math.round(performance.now()-restored.started));
  }else if(mode==='integration'){
    await run(['--import','tsx','--test','tests/'+suite]);
  }else{
    if(!invited)await serve(['../../node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(webPort),'--strictPort'],env.WEB_ORIGIN,'apps/web');
    const options=process.argv.slice(4).filter(arg=>arg!=='--compiled');
    await run(['node_modules/@playwright/test/cli.js','test',suite,...options]);
  }
}finally{
  for(const s of servers)s.child.kill();
  await Promise.allSettled(servers.map(s=>s.done));
  await tls?.close();
  if(created && !recovery)await admin.query('DROP DATABASE '+name+' WITH (FORCE)');
  await admin.end();
}
