import 'dotenv/config';
import {randomUUID, randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {readdirSync} from 'node:fs';
import net from 'node:net';
import pg from 'pg';

const mode=process.argv[2];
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
  for(let i=0;i<100;i++){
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
  await run(['node_modules/typescript/bin/tsc','-p','apps/api']);
  await run(['node_modules/prisma/build/index.js','migrate','deploy']);
  await run(['apps/api/dist/prisma/seed.js']);
  await serve(['apps/api/dist/src/main.js'],'http://127.0.0.1:'+apiPort+'/api/v1/me','.');
  if(mode==='integration'){
    const tests=readdirSync('tests').filter(n=>n.endsWith('.test.ts') && n!=='domain.test.ts').map(n=>'tests/'+n);
    await run(['--import','tsx','--test',...tests]);
  }else{
    await serve(['../../node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(webPort),'--strictPort'],env.WEB_ORIGIN,'apps/web');
    await run(['node_modules/@playwright/test/cli.js','test']);
  }
}finally{
  for(const s of servers)s.child.kill();
  await Promise.allSettled(servers.map(s=>s.done));
  if(created)await admin.query('DROP DATABASE '+name+' WITH (FORCE)');
  await admin.end();
}
