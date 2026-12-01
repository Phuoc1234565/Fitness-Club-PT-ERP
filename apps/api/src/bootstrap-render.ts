import { hash } from 'bcryptjs';
import { connectionString, demo } from './config';
import { Database, lock } from './db';

async function bootstrap(){
  const url=new URL(connectionString());
  if(process.env.RENDER!=='true' || process.env.NODE_ENV!=='staging' || demo() ||
     !/^\/nhip_club_demo(?:_[a-z0-9]+)?$/.test(url.pathname) ||
     !/^dpg-[a-z0-9-]+$/.test(url.hostname))
    throw new Error('Cơ sở dữ liệu không phải bản staging Render demo riêng.');
  const accounts=[
    {alias:'admin',role:'SUPER_ADMIN',password:process.env.HOSTED_DEMO_ADMIN_PASSWORD,name:'Quản trị demo'},
    {alias:'member',role:'MEMBER',password:process.env.HOSTED_DEMO_MEMBER_PASSWORD,name:'Hội viên demo'}
  ] as const;
  if(accounts.some(a=>!a.password || Buffer.byteLength(a.password)<32 || Buffer.byteLength(a.password)>72) ||
     accounts[0].password===accounts[1].password)throw new Error('Cần mật khẩu demo riêng theo từng vai trò.');

  const db=new Database();
  try {
    await db.$transaction(async tx=>{
      await lock(tx,'render-demo-bootstrap-v1');
      const {id:branchId}=await tx.branch.upsert({where:{name:'Thủ Dầu Một · Demo'},create:{name:'Thủ Dầu Một · Demo'},update:{}});
      for(const {alias,role,password,name} of accounts){
        const email=alias+'@club.example';
        if(await tx.user.findUnique({where:{email},select:{id:true}}))continue;
        const {id:userId}=await tx.user.create({data:{email,name,passwordHash:await hash(password!,12)}});
        await tx.roleAssignment.create({data:{userId,branchId,role}});
        if(role==='MEMBER')await tx.memberProfile.create({data:{userId,branchId}});
      }
      for(const p of [
        {name:'Vé gym 1 ngày',kind:'DAY' as const,sessions:0,months:0,price:50000},
        {name:'Sinh viên',kind:'TERM' as const,sessions:0,months:1,price:200000},
        {name:'Thẻ tập · 1 tháng',kind:'TERM' as const,sessions:0,months:1,price:650000},
        {name:'PT cá nhân · 10 buổi',kind:'PT' as const,sessions:10,months:3,price:3500000}
      ])await tx.plan.upsert({where:{branchId_name:{branchId,name:p.name}},update:{},create:{...p,branchId,
        chain:false,doorAccess:true,groupAccess:p.kind!=='DAY',freezeAllowed:p.kind!=='DAY',transferAllowed:p.kind!=='DAY',publicListing:true}});
    },{timeout:20000});
  }finally{await db.$disconnect()}
}

void bootstrap().catch(()=>{console.error('Không khởi tạo được danh mục/phiên demo Render. Kiểm tra database và secret.');process.exitCode=1});
