import { hash } from 'bcryptjs';
import type { Role } from '@prisma/client';
import { demo } from '../src/config';
import { Database, lock } from '../src/db';
import { localTime } from '../src/domain';
import { seedPortfolio } from './portfolio';

const seedRequirement='Seed yêu cầu dev/test, DEMO_MODE=true và DEMO_PASSWORD ít nhất 10 ký tự.';
const portfolioRequirement='Dùng database demo riêng có tên fitness_gd6_… hoặc database tạm của test runner.';

async function seed() {
  const catalogOnly=process.argv.includes('--catalog-only');
  const addGymCoach=process.argv.includes('--demo-gym-coach');
  const password = process.env.DEMO_PASSWORD;
  if (!demo() || !password || password.length<10) throw new Error(seedRequirement);
  const portfolio=process.argv.includes('--portfolio');
  if (portfolio && !/^\/fitness_(?:gd6|test)_[a-z0-9_]+$/.test(new URL(process.env.DATABASE_URL || '').pathname))
    throw new Error(portfolioRequirement);
  const db=new Database();
  const passwordHash=await hash(password,10);
  try {
    await db.$transaction(async tx=>{
      await lock(tx,'seed');
      const main=await tx.branch.upsert({where:{name:'Thủ Dầu Một'},create:{name:'Thủ Dầu Một'},update:{}});
      await tx.branch.upsert({where:{name:'Quận 1'},create:{name:'Quận 1'},update:{}});
      const branchId=main.id;
      const accounts:[string,string,Role][]=[
        ['admin','An Nguyễn','SUPER_ADMIN'],['manager','Minh Trần','BRANCH_MANAGER'],['sales','Linh Lê','SALES'],
        ['trainer','Khánh Phạm','TRAINER'],['gymcoach','Quân Võ · PT Gym','TRAINER'],['member','Mai Nguyễn','MEMBER'],['member2','Huy Lâm','MEMBER']
      ];
      for (const [alias,name,role] of (catalogOnly?(addGymCoach?accounts.filter(a=>a[0]==='gymcoach'):[]):accounts)) {
        const email=alias+'@club.example';
        const user=await tx.user.upsert({where:{email},create:{email,name,passwordHash},update:{}});
        await tx.roleAssignment.upsert({where:{userId_branchId_role:{userId:user.id,branchId,role}},create:{userId:user.id,branchId,role},update:{}});
        if (role==='MEMBER') {
          const photoPath=alias==='member'?'/demo/mai.jpg':'/demo/huy.jpg';
          await tx.memberProfile.upsert({where:{userId:user.id},create:{userId:user.id,branchId,photoPath},update:{}});
        }
      }
      const {id:trainerId}=await tx.user.findUniqueOrThrow({where:{email:'trainer@club.example'}});
      const gymCoach=await tx.user.findUnique({where:{email:'gymcoach@club.example'},select:{id:true,roles:{where:{branchId,role:'TRAINER'},select:{id:true}}}});
      for (const coachId of [trainerId,...(gymCoach?.roles.length?[gymCoach.id]:[])]) for (let weekday=0;weekday<7;weekday++) {
        const key={branchId,trainerId:coachId,weekday,fromMinute:360};
        await tx.trainerAvailability.upsert({where:{trainerId_branchId_weekday_fromMinute:key},create:{...key,toMinute:1320},update:{}});
      }
      for (const plan of [
        {name:'PT cá nhân · 10 buổi',kind:'PT' as const,sessions:10,months:3,price:3500000},
        {name:'Thẻ tập · 1 tháng',kind:'TERM' as const,sessions:0,months:1,price:650000},
        {name:'Sinh viên',kind:'TERM' as const,sessions:0,months:1,price:200000},
        {name:'Vé gym 1 ngày',kind:'DAY' as const,sessions:0,months:0,price:50000}
      ]) {
        await tx.plan.upsert({where:{branchId_name:{branchId,name:plan.name}},create:{...plan,branchId,chain:false,groupAccess:plan.kind!=='DAY',doorAccess:true,freezeAllowed:plan.kind!=='DAY',transferAllowed:plan.kind!=='DAY',publicListing:true},update:catalogOnly?{publicListing:true}:{}});
      }
      const room=await tx.room.upsert({where:{branchId_name:{branchId,name:'Studio 01'}},create:{branchId,name:'Studio 01'},update:{}});
      for (const [offset,name] of [[2,'Yoga nền tảng'],[3,'Yoga giãn cơ']] as const) {
        if (await tx.classSession.count({where:{branchId,name,startsAt:{gt:new Date()}}})) continue;
        const day=localTime(new Date());
        const startsAt=new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth(),day.getUTCDate()+offset,11));
        const endsAt=new Date(+startsAt+3600000);
        await lock(tx,'room:'+room.id,'trainer:'+trainerId);
        const overlap={startsAt:{lt:endsAt},endsAt:{gt:startsAt}};
        if (await tx.classSession.count({where:{cancelledAt:null,...overlap,OR:[{trainerId},{roomId:room.id}]}}) ||
            await tx.ptBooking.count({where:{trainerId,...overlap,status:{not:'CANCELLED'}}})) continue;
        await tx.classSession.create({data:{branchId,trainerId,roomId:room.id,name,capacity:1,startsAt,endsAt}});
      }
      if (portfolio) await seedPortfolio(tx,branchId,trainerId);
    },{timeout:30000});
  } finally { await db.$disconnect(); }
}
seed().then(()=>console.log(process.argv.includes('--demo-gym-coach')?'Đã bổ sung PT Gym demo, không đổi mật khẩu tài khoản cũ.':process.argv.includes('--catalog-only')?'Đã bổ sung danh mục và lớp mẫu, không đổi tài khoản.':'Đã chuẩn bị hai cơ sở và tài khoản demo.')).catch(e=>{
  console.error(e instanceof Error && [seedRequirement,portfolioRequirement].includes(e.message) ? e.message : 'Không thể seed. Kiểm tra kết nối, migration và dữ liệu demo.');
  process.exitCode=1;
});
