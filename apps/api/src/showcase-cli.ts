import { hash } from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import type { Role } from '@prisma/client';
import { connectionString, validateEnvironment } from './config';
import { Database, lock, type Tx } from './db';
import { DEFAULT_PT_RATE, expiry, localTime } from './domain';

const branchId='71000000-0000-4000-8000-000000000001';
const yogaId='71000000-0000-4000-8000-000000000002';
const profiles=[
  {alias:'member',name:'Vy Lâm',role:'MEMBER'},
  {alias:'guest',name:'Minh Vũ',role:'MEMBER'},
  {alias:'desk',name:'Lan Vũ',role:'SALES'},
  {alias:'trainer',name:'Hà Trần',role:'TRAINER'},
  {alias:'manager',name:'An Phạm',role:'BRANCH_MANAGER'}
] as const satisfies readonly {alias:string;name:string;role:Role}[];
type Alias=typeof profiles[number]['alias'];
const email=(alias:Alias)=>alias+'@invite.example';
class ProvisionInputError extends Error {}

function target(checkOnly:boolean){
  const url=new URL(connectionString());
  const db=url.pathname.slice(1);
  const address=url.hostname+':'+(url.port || '5432')+'/'+db;
  const expected=process.env.SHOWCASE_TARGET;
  // Blueprint binds the internal URL and the expected database name from the same resource.
  // Only the startup check can use that binding; operator writes need a separately confirmed address.
  const renderCheck=!expected && checkOnly && process.env.RENDER==='true' && process.env.SHOWCASE_DB_NAME===db;
  const targetOverride=['host','hostaddr','port','database','dbname','service','options'].some(key=>url.searchParams.has(key));
  if(!['staging','test'].includes(process.env.NODE_ENV || '') || process.env.DEMO_MODE!=='false' ||
     targetOverride || !['postgres:','postgresql:'].includes(url.protocol) || !/^nhip_gd7_[a-z0-9_]+$/.test(db) ||
     (expected!==address && !renderCheck))
    throw new ProvisionInputError('Đích cấp tài khoản chưa được xác nhận.');
  return db;
}

async function initialize(tx:Tx) {
  if(await tx.branch.count() || await tx.user.count())throw new ProvisionInputError('Cần DB riêng trống.');
  const passwords=profiles.map(p=>process.env['INVITE_'+p.alias.toUpperCase()+'_PASSWORD'] || '');
  if(new Set(passwords).size!==profiles.length || passwords.some(s=>s.length<16 || Buffer.byteLength(s)>72))
    throw new ProvisionInputError('Mỗi tài khoản cần một mật khẩu riêng từ 16 ký tự, tối đa 72 byte.');
  const branch=await tx.branch.create({data:{id:branchId,name:'Nhịp Club · Cơ sở trải nghiệm'}});
  const users=new Map<Alias,string>();
  for(const [i,p] of profiles.entries()){
    const u=await tx.user.create({data:{email:email(p.alias),name:p.name,passwordHash:await hash(passwords[i],12),
      roles:{create:{branchId,role:p.role}},...(p.role==='MEMBER'?{profile:{create:{branchId}}}:{})}});
    users.set(p.alias,u.id);
  }
  const now=new Date(),day=localTime(now);
  const startsAt=new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth(),day.getUTCDate()-1,1)); // 08:00 hôm qua.
  const trainerId=users.get('trainer')!;
  const contractStart=new Date(+startsAt-86400000);
  const room=await tx.room.create({data:{branchId,name:'Studio trải nghiệm'}});
  const classTime=new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth(),day.getUTCDate()+1,11));
  const session=await tx.classSession.create({data:{id:yogaId,branchId,roomId:room.id,trainerId,name:'Yoga trải nghiệm',
    startsAt:classTime,endsAt:new Date(+classTime+3600000),capacity:1}});
  for(const [alias,kind,name,sessions,months,price] of [
    ['member','PT','PT trải nghiệm · 10 buổi',10,3,3500000],['guest','TERM','Gym tự tập · 1 tháng',0,1,650000]
  ] as const){
    const member=await tx.memberProfile.findUniqueOrThrow({where:{userId:users.get(alias)!}});
    const rights={branchId,kind,months,price,currency:'VND',chain:false,doorAccess:true,groupAccess:true};
    const plan=await tx.plan.create({data:{...rights,name,sessions,publicListing:true}});
    const contract=await tx.membershipContract.create({data:{...rights,planId:plan.id,planName:name,memberId:member.id,total:sessions,
      remaining:sessions,status:'ACTIVE',startsAt:contractStart,endsAt:expiry(contractStart,months)}});
    await tx.auditLog.create({data:{branchId,actorId:users.get('manager')!,resourceId:contract.id,action:'SHOWCASE_CONTRACT_PROVISIONED',
      reason:'Hợp đồng mẫu dựng sẵn. Chưa phát sinh khoản thu.'}});
    if(alias==='member'){
      await tx.ptBooking.create({data:{memberId:member.id,contractId:contract.id,branchId,trainerId,startsAt,
        endsAt:new Date(+startsAt+3600000),rate:DEFAULT_PT_RATE}});
      await tx.classBooking.create({data:{classId:session.id,memberId:member.id}});
    }
  }
  await tx.trainerAvailability.createMany({data:Array.from({length:7},(_,weekday)=>({branchId,trainerId,weekday,fromMinute:360,toMinute:1320}))});
  return 'Đã cấp tài khoản và kịch bản tại '+branch.name+'.';
}

async function main(){
  const [command,alias,...extra]=process.argv.slice(2);
  const profile=profiles.find(p=>p.alias===alias);
  if(extra.length || !((['check','provision'].includes(command) && !alias) || (command==='revoke' && profile)))
    throw new ProvisionInputError('Chọn check, provision hoặc revoke kèm tên tài khoản mẫu.');
  validateEnvironment();
  const expected=target(command==='check'),db=new Database();
  try{
    const result=await db.$transaction(async tx=>{
      const [actual]=await tx.$queryRaw<{name:string}[]>`SELECT current_database() AS name`;
      if(actual.name!==expected)throw new ProvisionInputError('Tên DB thực tế không khớp.');
      if(command==='check')return 'Đã xác nhận đích database GĐ7.';
      await lock(tx,'showcase-gd7-provision');
      const branch=await tx.branch.findUnique({where:{id:branchId}});
      if(command==='provision'){
        if(!branch)return initialize(tx);
        const yoga=await tx.classSession.findUnique({where:{id:yogaId}});
        return yoga && !yoga.cancelledAt && yoga.startsAt>new Date()?'Kịch bản đã tồn tại.':
          'Ca Yoga mẫu đã đóng. Hãy provision một DB GĐ7 trống mới để làm mới toàn bộ kịch bản.';
      }
      if(!branch || !profile)throw new ProvisionInputError('Chưa có bộ tài khoản GĐ7.');
      const user=await tx.user.findFirstOrThrow({where:{email:email(profile.alias),roles:{some:{branchId,role:profile.role}}}});
      const disabled=await tx.user.updateMany({where:{id:user.id,enabled:true},data:{enabled:false}});
      const revoked=await tx.refreshSession.updateMany({where:{userId:user.id,revoked:false},data:{revoked:true}});
      if(!disabled.count && !revoked.count)return 'Tài khoản đã được thu hồi từ trước.';
      const requestId=randomUUID();
      await tx.auditLog.create({data:{branchId,resourceId:user.id,action:'INVITE_REVOKED',reason:'operator_cli',outcome:'success',requestId}});
      return 'Đã thu hồi lời mời. Mã thao tác '+requestId;
    },{timeout:30000});
    console.log(result);
  }finally{await db.$disconnect()}
}
main().catch(error=>{
  console.error(error instanceof ProvisionInputError?error.message:'Lệnh showcase thất bại. Kiểm tra môi trường, kết nối và migration.');
  process.exitCode=1;
});
