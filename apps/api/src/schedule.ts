import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Database, lock } from './db';
import { busyMember, changeClass, classAction, refreshQueues } from './class-queue';
import { Actor, allows, conflict, forbidden, member, missing } from './http';
import { audit, validAccess } from './club';
import { DEFAULT_PT_RATE, heldStatuses, localTime, trainerFee } from './domain';
import { demo } from './config';

const clash=()=>conflict('SLOT_CONFLICT','Khung giờ này đã có lịch tập.');
@Injectable()
export class Schedule {
  constructor(private db:Database) {}
  async book(actor:Actor,body:unknown) {
    const data=z.object({branchId:z.uuid(),trainerId:z.uuid(),contractId:z.uuid(),start:z.iso.datetime({offset:true})}).parse(body);
    return this.reserve(actor,{...data,memberId:member(actor).id});
  }

  async ptAction(actor:Actor,id:string,body:unknown){
    const {action,start,reason}=z.object({action:z.enum(['cancel','move','no-show']),start:z.iso.datetime({offset:true}).optional(),reason:z.string().trim().min(1).max(500).optional()}).parse(body);
    const b=await this.db.ptBooking.findUnique({where:{id}});
    if(!b)return missing();
    const own=actor.profile?.id===b.memberId;
    const staff=allows(actor,b.branchId,['BRANCH_MANAGER','SUPER_ADMIN']) || (b.trainerId===actor.id && allows(actor,b.branchId,['TRAINER']));
    if(!staff && (!own || action==='no-show'))return forbidden();
    if(!own && !reason)return conflict('REASON_REQUIRED','Nhập lý do xử lý.');
    if(action==='move'){
      if(!start)return conflict('INVALID_TIME','Chọn giờ mới.');
      return this.reserve(actor,{...b,start},id,reason);
    }
    return this.db.$transaction(async tx=>{
      await lock(tx,'booking:'+id);
      await lock(tx,'contract:'+b.contractId,'member:'+b.memberId,'trainer:'+b.trainerId);
      const current=await tx.ptBooking.findUniqueOrThrow({where:{id}});
      if(current.status!=='BOOKED' || (action==='cancel'?current.startsAt<=new Date():current.endsAt>new Date()))return conflict('PT_STATE','Không thể xử lý buổi PT tại thời điểm này.');
      const result=await tx.ptBooking.update({where:{id},data:{status:action==='cancel'?'CANCELLED':'NO_SHOW'}});
      await tx.auditLog.create({data:{actorId:actor.id,branchId:b.branchId,action:'PT_'+action.toUpperCase(),resourceId:id,reason}});
      return result;
    });
  }

  private async reserve(actor:Actor,{memberId,branchId,trainerId,contractId,start}:{memberId:string;branchId:string;trainerId:string;contractId:string;start:string},id?:string,reason?:string){
    const startsAt=new Date(start),endsAt=new Date(+startsAt+3600000);
    const local=localTime(startsAt),minute=local.getUTCHours()*60+local.getUTCMinutes();
    return this.db.$transaction(async tx=>{
      if(id)await lock(tx,'booking:'+id);
      await lock(tx,'contract:'+contractId,'member:'+memberId,'trainer:'+trainerId);
      if(id){
        const old=await tx.ptBooking.findUniqueOrThrow({where:{id}});
        if(old.status!=='BOOKED' || old.startsAt<=new Date())return conflict('PT_STATE','Chỉ đổi buổi chưa bắt đầu.');
      }
      if (startsAt<=new Date() || startsAt.getUTCSeconds() || startsAt.getUTCMilliseconds()) return conflict('INVALID_TIME','Chọn giờ tập trong tương lai, chính xác tới phút.');
      const c=await tx.membershipContract.findFirst({where:{id:contractId,memberId,kind:'PT',...validAccess(branchId,startsAt,endsAt)}});
      if (!c || !c.endsAt || c.endsAt<endsAt) return conflict('INVALID_CONTRACT','Gói PT chưa có hiệu lực trong khung giờ này.');
      const held=await tx.ptBooking.count({where:{contractId,id:{not:id},status:{in:[...heldStatuses]}}});
      if (c.remaining<=held) return conflict('NO_SESSIONS','Gói đã hết buổi có thể đặt.');
      const open=await tx.trainerAvailability.count({where:{branchId,trainerId,weekday:local.getUTCDay(),fromMinute:{lte:minute},toMinute:{gte:minute+60},
        trainer:{enabled:true,roles:{some:{role:'TRAINER',branchId}}}}});
      const overlaps={startsAt:{lt:endsAt},endsAt:{gt:startsAt}};
      if (!open || await tx.trainerLeave.count({where:{trainerId,...overlaps}})) return conflict('UNAVAILABLE','Huấn luyện viên không rảnh trong khung giờ này.');
      if (await busyMember(tx,memberId,startsAt,endsAt,id) ||
        await tx.ptBooking.count({where:{id:{not:id},trainerId,status:{not:'CANCELLED'},...overlaps}}) ||
        await tx.classSession.count({where:{trainerId,cancelledAt:null,...overlaps}})) return clash();
      if(id){
        const result=await tx.ptBooking.update({where:{id},data:{startsAt,endsAt}});
        await tx.auditLog.create({data:{actorId:actor.id,branchId,action:'PT_RESCHEDULED',resourceId:id,reason}});
        return result;
      }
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
      await lock(tx,'contract:'+b.contractId,'finance:'+b.branchId);
      const changed=await tx.membershipContract.updateMany({where:{id:b.contractId,remaining:{gt:0}},data:{remaining:{decrement:1}}});
      if (!changed.count) return conflict('NO_SESSIONS','Hợp đồng đã hết buổi.');
      await tx.sessionLedger.create({data:{bookingId:id,contractId:b.contractId,delta:-1}});
      await tx.commissionEntry.create({data:{bookingId:id,trainerId:b.trainerId,amount:trainerFee(b.rate),createdAt:new Date()}});
      await audit(tx,actor,b.branchId,'PT_CONFIRMED',id);
      return tx.ptBooking.update({where:{id},data:{status:'COMPLETED'}});
    });
  }

  bookClass(actor:Actor,id:string) { return changeClass(this.db,actor,id,{action:'book'}); }
  classAction(actor:Actor,id:string,body:unknown) { return changeClass(this.db,actor,id,classAction.parse(body)); }
  refreshQueues(ids:string[]) { return refreshQueues(this.db,ids); }
}
