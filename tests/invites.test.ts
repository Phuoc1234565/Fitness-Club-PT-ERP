import assert from 'node:assert/strict';
import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {io} from 'socket.io-client';
import {Database} from '../apps/api/src/db';
import {call} from './helpers';

test('Cấp, nạp lại và thu hồi lời mời trên database cách ly',async t=>{
  const db=new Database();
  t.after(()=>db.$disconnect());
  const cli=(args:string[],env=process.env)=>spawnSync(process.execPath,['apps/api/dist/src/showcase-cli.js',...args],{env,encoding:'utf8'});
  const login=(alias:string)=>call('auth/login','',{email:alias+'@invite.example',password:process.env['INVITE_'+alias.toUpperCase()+'_PASSWORD']});
  const snapshot=()=>Promise.all([
    db.user.findMany({orderBy:{id:'asc'}}),db.ptBooking.findMany(),db.classBooking.findMany(),db.classSession.findMany({orderBy:{id:'asc'}}),
    db.membershipContract.findMany({orderBy:{id:'asc'}}),db.auditLog.findMany({orderBy:{id:'asc'}})
  ]).then(rows=>JSON.stringify(rows));
  const initial=await snapshot();
  const binding={...process.env,RENDER:'true',SHOWCASE_TARGET:'',SHOWCASE_DB_NAME:new URL(process.env.DATABASE_URL!).pathname.slice(1)};
  assert.equal(cli(['check'],binding).status,0);
  assert.equal(cli(['check'],{...binding,SHOWCASE_DB_NAME:'wrong-db'}).status,1);
  assert.equal(cli(['provision'],binding).status,1);
  assert.equal(cli(['revoke','guest'],binding).status,1);
  assert.equal(cli(['provision'],{...process.env,SHOWCASE_TARGET:'incorrect'}).status,1);
  assert.equal(cli(['provision'],{...process.env,DEMO_MODE:'true'}).status,1);
  assert.equal(cli(['provision'],{...process.env,INVITE_MEMBER_PASSWORD:'different-password-for-test'}).status,0);
  assert.ok(initial===await snapshot(),'Nạp lại đã thay đổi dữ liệu hoặc mật khẩu.');
  assert.equal(await db.payment.count(),0);
  assert.equal(await db.roleAssignment.count({where:{role:'SUPER_ADMIN'}}),0);
  const [member,guest,desk,trainer]=await Promise.all(['member','guest','desk','trainer'].map(async alias=>{
    const res=await login(alias);assert.equal(res.status,201);return res.data.accessToken as string;
  }));
  const {id:branchId}=await db.branch.findFirstOrThrow();
  const pt=await db.ptBooking.findFirstOrThrow();
  assert.equal((await call('pt/bookings/'+pt.id+'/demo-complete',trainer,{})).status,403);
  assert.equal((await call('contracts/'+pt.contractId+'/payments',desk,{})).status,403);
  assert.equal((await call('finance/settlements?branchId='+branchId,desk)).status,404);
  const yoga=await db.classSession.findFirstOrThrow();
  const action=(token:string,value:string)=>call('classes/'+yoga.id+'/action',token,{action:value});
  assert.equal((await action(guest,'join')).data.status,'WAITING');
  assert.equal((await action(member,'cancel')).status,201);
  assert.equal((await action(guest,'claim')).data.status,'BOOKED');
  const room=(token:string,id?:string)=>new Promise<string>((resolve,reject)=>{
    const socket=io(process.env.WEB_ORIGIN!,{path:'/api/socket.io',transports:['websocket'],auth:{token,branchId:id},
      extraHeaders:{Origin:process.env.WEB_ORIGIN!},reconnection:false,timeout:4000});
    socket.once('connect',()=>{socket.close();resolve('ok')});
    socket.once('connect_error',error=>{socket.close();if(error.message==='timeout')reject(error);else resolve(error.message)});
  });
  assert.equal(await room(desk,branchId),'ok');
  assert.equal(await room(guest,branchId),'FORBIDDEN');
  assert.equal(await room(desk,'77777777-7777-4777-8777-777777777777'),'FORBIDDEN');
  const notice=await db.notification.create({data:{userId:(await call('me',member)).data.id,eventKey:'invite-test',
    title:'Lịch thử',body:'Nhắc lịch thử'}});
  assert.equal((await call('notifications',member)).data.unread,1);
  assert.equal((await call('notifications',guest)).data.unread,0);
  assert.equal((await call('notifications/'+notice.id+'/read',guest,{})).status,404);
  const past=new Date(Date.now()-86400000);
  await db.classSession.update({where:{id:yoga.id},data:{startsAt:past,endsAt:new Date(+past+3600000)}});
  await db.classSession.create({data:{name:yoga.name,branchId,trainerId:yoga.trainerId,roomId:yoga.roomId,
    startsAt:yoga.startsAt,endsAt:yoga.endsAt,capacity:2}});
  const history=await snapshot();
  const again=cli(['provision']);
  assert.equal(again.status,0);assert.match(again.stdout,/DB GĐ7 trống mới/);
  assert.ok(history===await snapshot(),'Ca khác hoặc lịch sử lớp đã thay đổi.');
  const drillStart=performance.now();
  const timeline=(step:string)=>t.diagnostic('T+'+Math.round(performance.now()-drillStart)+' ms · '+step);
  const denied=await call('auth/login','',{email:'guest@invite.example',password:'invalid-lab-input'});
  assert.equal(denied.status,401);
  const failure=await db.auditLog.findFirstOrThrow({where:{requestId:denied.headers.get('x-request-id')!}});
  assert.deepEqual([failure.action,failure.outcome,failure.reason,failure.actorId,failure.resourceId],
    ['LOGIN_FAILED','denied',null,null,null]);
  timeline('401 và sự kiện LOGIN_FAILED khớp request ID');
  const guestLogin=await login('guest');
  const cookie=guestLogin.headers.getSetCookie()[0].split(';')[0];
  const refresh=()=>fetch(process.env.WEB_ORIGIN+'/api/v1/auth/refresh',{method:'POST',headers:{origin:process.env.WEB_ORIGIN!,cookie}});
  const revocation=cli(['revoke','guest']);
  assert.equal(revocation.status,0);
  const revokeEvent=await db.auditLog.findFirstOrThrow({where:{action:'INVITE_REVOKED'}});
  assert.equal(revokeEvent.outcome,'success');
  assert.ok(revokeEvent.requestId && revocation.stdout.includes(revokeEvent.requestId));
  assert.equal(revokeEvent.resourceId,(await db.user.findUniqueOrThrow({where:{email:'guest@invite.example'}})).id);
  timeline('CLI thu hồi guest và ghi audit trong cùng giao dịch');
  assert.equal((await call('me',guest)).status,401);
  assert.equal((await refresh()).status,401);
  assert.equal((await login('guest')).status,401);
  assert.equal(cli(['provision']).status,0);
  assert.equal((await login('guest')).status,401);
  assert.equal((await call('me',member)).status,200);
  timeline('Guest access/refresh/đăng nhập bị từ chối, phiên member trả 200');
  const otherFamily=await login('member');
  const logout=await fetch(process.env.WEB_ORIGIN+'/api/v1/auth/logout',{method:'POST',
    headers:{origin:process.env.WEB_ORIGIN!,cookie:otherFamily.headers.getSetCookie()[0].split(';')[0]}});
  assert.equal(logout.status,201);
  assert.equal((await call('me',otherFamily.data.accessToken)).status,401);
  assert.equal((await call('me',member)).status,200);
  const ended=await db.auditLog.findFirstOrThrow({where:{requestId:logout.headers.get('x-request-id')!}});
  assert.deepEqual([ended.action,ended.outcome,ended.reason],['SESSION_REVOKED','success','logout']);
});
