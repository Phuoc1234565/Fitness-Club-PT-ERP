import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Database, lock, Tx } from './db';
import { Actor, allows, conflict, forbidden, member, missing } from './http';
import { audit, validAccess } from './club';
import { DEFAULT_PT_RATE, heldStatuses, localTime, trainerFee } from './domain';
import { demo } from './config';

async function memberBusy(tx:Tx,memberId:string,startsAt:Date,endsAt:Date) {
  const overlaps={startsAt:{lt:endsAt},endsAt:{gt:startsAt}};
  return await tx.ptBooking.count({where:{memberId,status:{not:'CANCELLED'},...overlaps}}) > 0 ||
    await tx.classBooking.count({where:{memberId,session:overlaps}}) > 0;
}
const clash=()=>conflict('SLOT_CONFLICT','Khung giờ này đã có lịch tập.');
@Injectable()
export class Schedule {
  constructor(private db:Database) {}
  async book(actor:Actor,body:unknown) {
    const memberId=member(actor).id;
    const {branchId,trainerId,contractId,start}=z.object({branchId:z.uuid(),trainerId:z.uuid(),contractId:z.uuid(),start:z.iso.datetime({offset:true})}).parse(body);
    const startsAt=new Date(start), endsAt=new Date(startsAt.getTime()+3600000);
    const local=localTime(startsAt), minute=local.getUTCHours()*60+local.getUTCMinutes();
    return this.db.$transaction(async tx=>{
      await lock(tx,'contract:'+contractId,'member:'+memberId,'trainer:'+trainerId);
      if (startsAt<=new Date() || startsAt.getUTCSeconds() || startsAt.getUTCMilliseconds()) return conflict('INVALID_TIME','Chọn giờ tập trong tương lai, chính xác tới phút.');
      const c=await tx.membershipContract.findFirst({where:{id:contractId,memberId,kind:'PT',...validAccess(branchId,new Date())}});
      if (!c || !c.endsAt || c.endsAt<endsAt) return conflict('INVALID_CONTRACT','Gói PT chưa có hiệu lực trong khung giờ này.');
      const held=await tx.ptBooking.count({where:{contractId,status:{in:[...heldStatuses]}}});
      if (c.remaining<=held) return conflict('NO_SESSIONS','Gói đã hết buổi có thể đặt.');
      const open=await tx.trainerAvailability.count({where:{branchId,trainerId,weekday:local.getUTCDay(),fromMinute:{lte:minute},toMinute:{gte:minute+60},
        trainer:{enabled:true,roles:{some:{role:'TRAINER',branchId}}}}});
      const overlaps={startsAt:{lt:endsAt},endsAt:{gt:startsAt}};
      if (!open || await tx.trainerLeave.count({where:{trainerId,...overlaps}})) return conflict('UNAVAILABLE','Huấn luyện viên không rảnh trong khung giờ này.');
      if (await memberBusy(tx,memberId,startsAt,endsAt) ||
        await tx.ptBooking.count({where:{trainerId,status:{not:'CANCELLED'},...overlaps}}) ||
        await tx.classSession.count({where:{trainerId,...overlaps}})) return clash();
      const booking=await tx.ptBooking.create({data:{branchId,memberId,trainerId,contractId,startsAt,endsAt,rate:DEFAULT_PT_RATE}});
      await audit(tx,actor,branchId,'PT_BOOKED',booking.id);
      return booking;
    });
  }

  async mark(actor:Actor,id:string,simulate:boolean) {
    if (simulate && !demo()) return forbidden();
    return this.db.$transaction(async tx=>{
      await lock(tx,'booking:'+id);
      const b=await tx.ptBooking.findUnique({where:{id}});
      if (!b || b.trainerId!==actor.id || !allows(actor,b.branchId,['TRAINER'])) return missing();
      if (b.status==='AWAITING_MEMBER_CONFIRMATION' || b.status==='COMPLETED') return b;
      if (b.status!=='BOOKED' || (!simulate && b.endsAt>new Date())) return conflict('PT_STATE','Chỉ đánh dấu sau khi buổi tập kết thúc.');
      const updated=await tx.ptBooking.update({where:{id},data:{status:'AWAITING_MEMBER_CONFIRMATION'}});
      await audit(tx,actor,b.branchId,simulate?'PT_TAUGHT_DEMO':'PT_TAUGHT',id);
      return updated;
    });
  }

  async confirm(actor:Actor,id:string) {
    const memberId=member(actor).id;
    return this.db.$transaction(async tx=>{
      await lock(tx,'booking:'+id);
      const b=await tx.ptBooking.findUnique({where:{id}});
      if (!b || b.memberId!==memberId) return missing();
      if (b.status==='COMPLETED') return b;
      if (b.status!=='AWAITING_MEMBER_CONFIRMATION') return conflict('PT_STATE','Huấn luyện viên cần đánh dấu đã dạy trước.');
      await lock(tx,'contract:'+b.contractId);
      const changed=await tx.membershipContract.updateMany({where:{id:b.contractId,remaining:{gt:0}},data:{remaining:{decrement:1}}});
      if (!changed.count) return conflict('NO_SESSIONS','Hợp đồng đã hết buổi.');
      await tx.sessionLedger.create({data:{bookingId:id,contractId:b.contractId,delta:-1}});
      await tx.commissionEntry.create({data:{bookingId:id,trainerId:b.trainerId,amount:trainerFee(b.rate)}});
      await audit(tx,actor,b.branchId,'PT_CONFIRMED',id);
      return tx.ptBooking.update({where:{id},data:{status:'COMPLETED'}});
    });
  }

  async bookClass(actor:Actor,id:string) {
    const memberId=member(actor).id;
    return this.db.$transaction(async tx=>{
      await lock(tx,'class:'+id,'member:'+memberId);
      const session=await tx.classSession.findUnique({where:{id},include:{_count:{select:{bookings:true}}}});
      if (!session) return missing();
      const entitlement=await tx.membershipContract.findFirst({where:{memberId,groupAccess:true,...validAccess(session.branchId,new Date()),endsAt:{gte:session.endsAt}}});
      if (!entitlement) return forbidden();
      if (await tx.classBooking.findUnique({where:{classId_memberId:{classId:id,memberId}}})) return conflict('ALREADY_BOOKED','Bạn đã đặt chỗ ở lớp này.');
      if (session.startsAt<=new Date()) return conflict('CLASS_CLOSED','Lớp đã bắt đầu.');
      if (session._count.bookings>=session.capacity) return conflict('CLASS_FULL','Lớp đã đủ chỗ.');
      if (await memberBusy(tx,memberId,session.startsAt,session.endsAt)) return clash();
      const booking=await tx.classBooking.create({data:{classId:id,memberId}});
      await audit(tx,actor,session.branchId,'CLASS_BOOKED',booking.id);
      return booking;
    });
  }
}
