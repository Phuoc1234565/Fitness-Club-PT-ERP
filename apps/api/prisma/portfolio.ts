import { activatePaidContract } from '../src/activation';
import { lock, type Tx } from '../src/db';
import { localTime } from '../src/domain';

// These contracts also identify the scenario after a participant changes its state.
const ptId='64000000-0000-4000-8000-000000000001';
const monthId='64000000-0000-4000-8000-000000000002';
const oldTicketId='64000000-0000-4000-8000-000000000003';

export async function seedPortfolio(tx:Tx,branchId:string,trainerId:string) {
  if (await tx.membershipContract.findUnique({where:{id:ptId}})) return;
  const member=(email:string)=>tx.memberProfile.findFirstOrThrow({where:{branchId,user:{email}}});
  const mai=await member('member@club.example');
  const huy=await member('member2@club.example');
  const sales=await tx.user.findUniqueOrThrow({where:{email:'sales@club.example'}});
  const now=new Date();
  const day=localTime(now);
  // Noon Vietnam time on the 15th of the last closed month.
  const previousMonth=new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth()-1,15,5));

  await lock(tx,'finance:'+branchId);
  for (const [id,memberId,name,at] of [
    [oldTicketId,huy.id,'Vé gym 1 ngày',previousMonth],
    [monthId,huy.id,'Thẻ tập · 1 tháng',now],
    [ptId,mai.id,'PT cá nhân · 10 buổi',now]
  ] as const) {
    const plan=await tx.plan.findUniqueOrThrow({where:{branchId_name:{branchId,name}}});
    const contract=await tx.membershipContract.create({data:{
      id,branchId,memberId,planId:plan.id,planName:name,kind:plan.kind,months:plan.months,
      total:plan.sessions,remaining:plan.sessions,price:plan.price,currency:plan.currency,
      doorAccess:plan.doorAccess,groupAccess:plan.groupAccess,chain:plan.chain,
      freezeAllowed:plan.freezeAllowed,transferAllowed:plan.transferAllowed,createdAt:at
    }});
    await tx.auditLog.create({data:{branchId,actorId:sales.id,resourceId:id,action:'CONTRACT_CREATED',createdAt:at}});
    await activatePaidContract(tx,contract,sales.id,'DEMO',at);
  }
  const yoga=await tx.classSession.findFirstOrThrow({where:{
    branchId,name:'Yoga nền tảng',cancelledAt:null,startsAt:{gt:now},bookings:{none:{}}
  },orderBy:{startsAt:'asc'}});
  await tx.classBooking.create({data:{classId:yoga.id,memberId:mai.id}});
  await tx.trainerAssignment.create({data:{branchId,memberId:mai.id,trainerId}});
  await tx.bodyMeasurement.create({data:{
    branchId,memberId:mai.id,trainerId,measuredAt:day.toISOString().slice(0,10),
    weightKg:60,muscleKg:24,fatPercent:25
  }});
}
