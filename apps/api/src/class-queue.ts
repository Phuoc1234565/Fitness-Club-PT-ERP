import { ClassSession } from '@prisma/client';
import { z } from 'zod';
import { validAccess } from './club';
import { Database, lock, Tx } from './db';
import { Actor, allows, conflict, forbidden, member, missing } from './http';

export const classAction=z.object({
  action:z.enum(['book','join','leave','claim','cancel','move','no-show','cancel-class','reschedule-class']),
  targetId:z.uuid().optional(),memberId:z.uuid().optional(),start:z.iso.datetime({offset:true}).optional(),
  reason:z.string().trim().min(1).max(500).optional()
});
export async function busyMember(tx:Tx,memberId:string,start:Date,end:Date,skipPt?:string,skipClass?:string){
  const range={startsAt:{lt:end},endsAt:{gt:start}};
  const [pt,group]=await Promise.all([
    tx.ptBooking.count({where:{memberId,id:{not:skipPt},status:{notIn:['CANCELLED','NO_SHOW']},...range}}),
    tx.classBooking.count({where:{memberId,classId:{not:skipClass},OR:[{status:'BOOKED'},{status:'OFFERED',offerUntil:{gt:new Date()}}],session:{cancelledAt:null,...range}}})
  ]);
  return pt+group>0;
}
async function eligible(tx:Tx,memberId:string,s:ClassSession,skipClass=s.id){
  const right=await tx.membershipContract.findFirst({where:{memberId,member:{user:{enabled:true}},groupAccess:true,...validAccess(s.branchId,s.startsAt,s.endsAt)},select:{id:true}});
  if(!right)return 'Gói không đủ quyền tham gia lớp.';
  if(await busyMember(tx,memberId,s.startsAt,s.endsAt,undefined,skipClass))return 'Trùng lịch tập.';
  return null;
}
async function participants(tx:Tx,ids:string[],extra:string[]=[],trainers:string[]=[]){
  await lock(tx,...ids.map(id=>'class:'+id));
  const people=await tx.classBooking.findMany({where:{classId:{in:ids},status:{in:['BOOKED','WAITING','OFFERED']}},select:{memberId:true}});
  await lock(tx,...[...extra,...people.map(p=>p.memberId)].map(id=>'member:'+id),...trainers.map(id=>'trainer:'+id));
}
async function available(tx:Tx,s:ClassSession){
  return s.capacity-await tx.classBooking.count({where:{classId:s.id,status:{in:['BOOKED','OFFERED']}}});
}
async function promote(tx:Tx,s:ClassSession){
  const now=new Date();
  await tx.classBooking.updateMany({where:{classId:s.id,status:'OFFERED',offerUntil:{lte:now}},data:{status:'EXPIRED',offerUntil:null,reason:'Hết thời hạn nhận suất.'}});
  if(s.cancelledAt || s.startsAt<=now)return;
  let free=await available(tx,s);
  if(!free)return;
  const waiting=await tx.classBooking.findMany({where:{classId:s.id,status:'WAITING'},orderBy:[{queuedAt:'asc'},{id:'asc'}]});
  for(const row of waiting){
    const reason=await eligible(tx,row.memberId,s);
    if(reason)await tx.classBooking.update({where:{id:row.id},data:{status:'SKIPPED',reason}});
    else{
      const offeredAt=new Date();
      await tx.classBooking.update({where:{id:row.id},data:{
        status:'OFFERED',updatedAt:offeredAt,offerUntil:new Date(Math.min(+s.startsAt,+offeredAt+600000))
      }});
      if(--free===0)break;
    }
  }
}
export async function refreshQueues(db:Database,ids:string[]){
  const pending=await db.classBooking.findMany({where:{classId:{in:ids},status:{in:['OFFERED','WAITING']}},distinct:['classId'],select:{classId:true}});
  for(const {classId} of pending)await db.$transaction(async tx=>{
    await participants(tx,[classId]);
    await promote(tx,await tx.classSession.findUniqueOrThrow({where:{id:classId}}));
  });
}
export async function changeClass(db:Database,actor:Actor,id:string,input:z.infer<typeof classAction>){
  const {action,reason,targetId}=input;
  return db.$transaction(async tx=>{
    const initial=await tx.classSession.findUnique({where:{id}});
    if(!initial)return missing();
    const managed=allows(actor,initial.branchId,['SUPER_ADMIN','BRANCH_MANAGER']) ||
      (allows(actor,initial.branchId,['TRAINER']) && initial.trainerId===actor.id);
    const whole=action==='cancel-class'||action==='reschedule-class';
    if((whole || action==='no-show' || input.memberId) && !managed)return forbidden();
    const memberId=whole?'':input.memberId ?? member(actor).id;
    const byStaff=whole || !!input.memberId || action==='no-show';
    if(byStaff && !reason)return conflict('REASON_REQUIRED','Nhập lý do xử lý.');
    if(action==='move' && (!targetId || targetId===id))return conflict('TARGET','Chọn lớp khác.');
    const ids=action==='move'?[id,targetId!]:[id];
    await participants(tx,ids,memberId?[memberId]:[],whole?[initial.trainerId]:[]);
    const s=await tx.classSession.findUniqueOrThrow({where:{id}});
    if(s.cancelledAt || (action==='no-show'?s.endsAt>new Date():s.startsAt<=new Date()))return conflict('CLASS_CLOSED','Không thể thao tác tại thời điểm này.');
    const log=(resourceId:string)=>tx.auditLog.create({data:{branchId:s.branchId,actorId:actor.id,action:'CLASS_'+action.toUpperCase(),resourceId,reason}});
    if(action==='cancel-class'){
      await tx.classSession.update({where:{id},data:{cancelledAt:new Date()}});
      await tx.classBooking.updateMany({where:{classId:id,status:{in:['BOOKED','WAITING','OFFERED']}},data:{status:'CANCELLED',offerUntil:null,reason}});
      await log(id);return {ok:true};
    }
    if(action==='reschedule-class'){
      if(!input.start)return conflict('INVALID_TIME','Chọn giờ mới.');
      const startsAt=new Date(input.start),endsAt=new Date(+startsAt+(+s.endsAt-+s.startsAt));
      const range={startsAt:{lt:endsAt},endsAt:{gt:startsAt}};
      await lock(tx,'room:'+s.roomId);
      if(startsAt<=new Date() || await tx.classSession.count({where:{id:{not:id},cancelledAt:null,...range,OR:[{roomId:s.roomId},{trainerId:s.trainerId}]}}) ||
        await tx.ptBooking.count({where:{trainerId:s.trainerId,status:{not:'CANCELLED'},...range}}) ||
        await tx.trainerLeave.count({where:{trainerId:s.trainerId,...range}}))return conflict('SLOT_CONFLICT','Giờ mới không khả dụng.');
      const rows=await tx.classBooking.findMany({where:{classId:id,status:{in:['BOOKED','OFFERED']}}});
      for(const row of rows){
        const issue=await eligible(tx,row.memberId,{...s,startsAt,endsAt});
        if(issue)return conflict('CLASS_CONFLICT',issue);
      }
      await tx.classSession.update({where:{id},data:{startsAt,endsAt}});
      await tx.classBooking.updateMany({where:{classId:id,status:'OFFERED',offerUntil:{gt:startsAt}},data:{offerUntil:startsAt}});
      await log(id);return {ok:true};
    }
    await promote(tx,s);
    const key={classId:id,memberId};
    const row=await tx.classBooking.findUnique({where:{classId_memberId:key}});
    if(['book','join','claim'].includes(action)){
      if(row?.status==='BOOKED')return conflict('ALREADY_BOOKED','Bạn đã đặt chỗ ở lớp này.');
      const issue=await eligible(tx,memberId,s);
      if(issue)return conflict('INELIGIBLE',issue);
      if(action==='claim'){
        if(row?.status!=='OFFERED' || !row.offerUntil || row.offerUntil<=new Date())return conflict('OFFER_EXPIRED','Suất giữ đã hết hiệu lực.');
      }else{
        if(row && ['WAITING','OFFERED'].includes(row.status))return conflict('IN_QUEUE','Bạn đang ở trong hàng chờ.');
        const free=await available(tx,s);
        if(action==='join' && free>0)return conflict('SEAT_AVAILABLE','Lớp đang còn chỗ.');
        if(action==='book' && free<=0)return conflict('CLASS_FULL','Lớp đã đủ chỗ.');
      }
      const state={status:action==='join'?'WAITING':'BOOKED',queuedAt:action==='join'?new Date():null,reason:null,offerUntil:null};
      const result=await tx.classBooking.upsert({where:{classId_memberId:key},create:{...key,...state},update:state});
      await log(result.id);return result;
    }
    if(!row || (action==='leave'?!['WAITING','OFFERED'].includes(row.status):row.status!=='BOOKED'))return conflict('CLASS_STATE','Không có chỗ đặt hoặc lượt chờ phù hợp.');
    if(action==='move'){
      const target=await tx.classSession.findUnique({where:{id:targetId}});
      if(!target || target.branchId!==s.branchId || target.cancelledAt || target.startsAt<=new Date())return conflict('TARGET','Lớp đích không khả dụng.');
      await promote(tx,target);
      const issue=await eligible(tx,memberId,target,id);
      if(issue || await available(tx,target)<=0)return conflict('TARGET',issue || 'Lớp đích đã đầy.');
      const dest={classId:target.id,memberId};
      const existing=await tx.classBooking.findUnique({where:{classId_memberId:dest}});
      if(existing && ['WAITING','OFFERED','BOOKED'].includes(existing.status))return conflict('TARGET','Đã có đăng ký ở lớp đích.');
      await tx.classBooking.upsert({where:{classId_memberId:dest},create:dest,update:{status:'BOOKED',reason:null,queuedAt:null,offerUntil:null}});
    }
    await tx.classBooking.update({where:{id:row.id},data:{status:action==='no-show'?'NO_SHOW':'CANCELLED',offerUntil:null,reason}});
    await log(row.id);await promote(tx,s);return {ok:true};
  },{timeout:20000});
}
