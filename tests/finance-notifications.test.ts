import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { io } from 'socket.io-client';
import { unzipSync, strFromU8 } from 'fflate';
import { call, signIn } from './helpers';
import { createRequire } from 'node:module';
const load=createRequire(__filename);
const {saleFee}=load('../apps/api/dist/src/finance.js') as typeof import('../apps/api/src/finance');
const {Reminders}=load('../apps/api/dist/src/notifications.js') as typeof import('../apps/api/src/notifications');
const {Database}=load('../apps/api/dist/src/db.js') as typeof import('../apps/api/src/db');

test('GĐ4: đối soát, hoàn tiền, xuất file và nhắc lịch có phân quyền',async t=>{
  assert.equal(saleFee(9_000_000n,2_000_000),80_000);
  const [manager,sales,member,member2,admin]=await Promise.all(['manager','sales','member','member2','admin'].map(signIn));
  const {id:memberId,branchId}=(await call('me',member)).data.profile;
  const alt=(await call('branches',admin)).data.find((b:{id:string})=>b.id!==branchId).id;
  const plan=(await call('workspace?branchId='+branchId,sales)).data.plans.find((p:{name:string})=>p.name==='Sinh viên');
  const db=new pg.Client({connectionString:process.env.DATABASE_URL});await db.connect();t.after(()=>db.end());
  const c=await call('contracts',sales,{branchId,memberId,planId:plan.id});assert.equal(c.status,201);
  const contract=c.data.id as string;
  const paid=await call('contracts/'+contract+'/payments',sales,{});assert.equal(paid.status,201);
  const today=new Date(Date.now()+25200000).toISOString().slice(0,10);
  const filter={branchId,from:today,to:today};
  async function file(path:string,token:string,body:unknown){
    return fetch('http://127.0.0.1:'+process.env.PORT+'/api/v1/documents/'+path,{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)
    });
  }
  await t.test('Chỉ chủ gói / nhân viên cơ sở tải hợp đồng; chỉ quản lý tải báo cáo',async()=>{
    assert.equal((await file('contracts/'+contract,member2,{})).status,404);
    assert.equal((await file('branch-report/xlsx',manager,{...filter,branchId:alt})).status,404);
    assert.equal((await file('branch-report/pdf',sales,filter)).status,404);
    const contractFile=await file('contracts/'+contract,member,{});
    assert.equal(contractFile.status,200);
    assert.equal(contractFile.headers.get('content-type'),'application/pdf');
    assert.equal(Buffer.from(await contractFile.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
    const report=await file('branch-report/xlsx',manager,filter);
    assert.equal(report.status,200);
    const files=unzipSync(new Uint8Array(await report.arrayBuffer()));
    assert.ok(files['xl/worksheets/sheet1.xml']);
    const strings=Object.entries(files).filter(([name])=>name.endsWith('.xml')).map(([,bytes])=>strFromU8(bytes)).join('');
    assert.match(strings,/Thủ Dầu Một/);
    assert.match(strings,/200000/);
    const pdf=await file('branch-report/pdf',manager,filter);
    assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
  });
  await t.test('Hoàn đồng thời chỉ một lần; giữ thanh toán và đảo hoa hồng',async()=>{
    const refund=(actor:string)=>call('finance/refunds/'+contract,actor,{reason:'Thử hoàn gói chưa sử dụng'});
    assert.equal((await refund(sales)).status,404);
    const [r1,r2]=await Promise.all([refund(manager),refund(manager)]);
    assert.equal(r1.status,201);assert.deepEqual(r1.data,r2.data);
    const entry=(await db.query('SELECT amount, adjustment FROM "SaleCommission" WHERE "paymentId"=$1 ORDER BY adjustment',[paid.data.id])).rows;
    assert.deepEqual(entry,[{amount:6000,adjustment:false},{amount:-6000,adjustment:true}]);
    const totals=(await call('reports/branch?'+new URLSearchParams(filter),manager)).data;
    assert.deepEqual([totals.collectedVnd,totals.refundedVnd,totals.netVnd],['200000','200000','0']);
  });
  await t.test('Đối soát cố định số tiền khi chốt; duyệt trước khi ghi chi trả',async()=>{
    const d=new Date(Date.now()+25200000);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-1);
    const month=d.toISOString().slice(0,7);
    await db.query('UPDATE "SaleCommission" SET "createdAt"=$1 WHERE "paymentId"=$2',[month+'-02T12:00:00Z',paid.data.id]);
    assert.equal((await call('finance/settlements',manager,{branchId,month:today.slice(0,7)})).status,409);
    assert.equal((await call('finance/settlements',sales,{branchId,month})).status,404);
    const draft=await call('finance/settlements',manager,{branchId,month});
    assert.equal(draft.status,201);assert.equal(draft.data.lines[0].amount,'0');
    const advance=(status:string)=>call('finance/settlements/'+draft.data.id+'/advance',manager,{status});
    assert.equal((await advance('PAID')).status,409);
    assert.equal((await advance('APPROVED')).data.status,'APPROVED');
    assert.equal((await advance('PAID')).data.status,'PAID');
    const saved=(await call('finance/settlements',manager,{branchId,month})).data;
    assert.equal(saved.id,draft.data.id);
    assert.equal((await db.query('SELECT count(*)::int AS count FROM "AuditLog" WHERE "resourceId"=$1',[saved.id])).rows[0].count,3);
  });
  await t.test('Nhắc lịch chống gửi lặp, không đọc được của người khác; Socket có xác thực',async()=>{
    const group=(await call('workspace?branchId='+branchId,sales)).data.classes[0];
    const start=(await db.query('SELECT "startsAt" FROM "ClassSession" WHERE id=$1',[group.id])).rows[0].startsAt as Date;
    await db.query('INSERT INTO "ClassBooking" (id,"memberId","classId","updatedAt") VALUES (gen_random_uuid()::text,$1,$2,now())',[memberId,group.id]);
    const prisma=new Database();try{
      const reminders=new Reminders(prisma);
      await reminders.deliver(new Date(+start-3600001));
      assert.equal((await call('notifications',member)).data.unread,0);
      await reminders.deliver(new Date(+start-3599000));
      await reminders.deliver(new Date(+start-3598000));
      const list=(await call('notifications',member)).data;
      assert.equal(list.unread,1);assert.equal(list.items.length,1);
      assert.equal((await call('notifications/'+list.items[0].id+'/read',member2,{})).status,404);
      assert.equal((await call('notifications/'+list.items[0].id+'/read',member,{})).status,201);
      assert.equal((await call('notifications',member)).data.unread,0);
    } finally{await prisma.$disconnect()}
    async function connect(token:string,room?:string){
      const socket=io('http://127.0.0.1:'+process.env.PORT,{path:'/api/socket.io',transports:['websocket'],auth:{token,branchId:room},extraHeaders:{Origin:process.env.WEB_ORIGIN!},reconnection:false});
      return new Promise<string>(resolve=>{
        const finish=(value:string)=>{clearTimeout(timer);socket.disconnect();resolve(value)};
        const timer=setTimeout(()=>finish('timeout'),4000);
        socket.once('connect',()=>finish('ok'));
        socket.once('connect_error',err=>finish(err.message));
      })
    }
    assert.equal(await connect(member),'ok');assert.equal(await connect(''),'UNAUTHENTICATED');
    assert.equal(await connect(member,branchId),'FORBIDDEN');
    assert.equal(await connect(sales,alt),'FORBIDDEN');
    const counter=io('http://127.0.0.1:'+process.env.PORT,{path:'/api/socket.io',transports:['websocket'],auth:{token:sales,branchId},extraHeaders:{Origin:process.env.WEB_ORIGIN!},reconnection:false});
    try{
      await new Promise<void>((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error('Socket quầy không kết nối')),4000);
        counter.once('connect',()=>{clearTimeout(timer);resolve()});
      });
      const next=await call('contracts',sales,{branchId,memberId,planId:plan.id});
      assert.equal((await call('contracts/'+next.data.id+'/payments',sales,{})).status,201);
      const qr=await call('check-in/tokens',member,{});
      const event=new Promise<boolean>(resolve=>{
        const timer=setTimeout(()=>resolve(false),4000);
        counter.once('visits-changed',()=>{clearTimeout(timer);resolve(true)});
      });
      assert.equal((await call('check-in/scan',sales,{branchId,token:qr.data.token})).status,201);
      assert.equal(await event,true);
      const refund=await call('finance/refunds/'+next.data.id,manager,{reason:'Gói đã sử dụng phải bị chặn'});
      assert.equal(refund.data.code,'REFUND_USED');
    }finally{counter.disconnect()}
    // Bring the fixture into the real worker's window after the deterministic clock checks.
    await db.query(`UPDATE "ClassSession" SET "startsAt"=now()+interval '30 minutes',
      "endsAt"=now()+interval '90 minutes' WHERE id=$1`,[group.id]);
    const deadline=Date.now()+55_000;
    let unread=0;
    while (!unread && Date.now()<deadline) {
      await new Promise(resolve=>setTimeout(resolve,1000));
      unread=(await call('notifications',member)).data.unread;
    }
    assert.equal(unread,1,'Bộ xử lý nền phải tự tạo thông báo cho giờ mới');
  });
});
