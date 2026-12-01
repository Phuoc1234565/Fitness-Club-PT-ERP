import {Controller,Get,Post,Param,Req,Body,Query,Injectable,UseGuards} from '@nestjs/common';
import {z} from 'zod';
import type {MembershipContract} from '@prisma/client';
import {Database,Tx,lock} from './db';
import {audit,validAccess} from './club';
import {SessionGuard} from './auth';
import {Actor,ApiRequest,allows,conflict,forbidden,member,missing} from './http';

const reason=z.string().trim().min(1).max(500);
const common={contractId:z.uuid(),reason};
const request=z.discriminatedUnion('kind',[
  z.object({...common,kind:z.literal('FREEZE'),start:z.iso.date(),end:z.iso.date()}),
  z.object({...common,kind:z.literal('TRANSFER'),recipientEmail:z.email().transform(v=>v.toLowerCase())})
]);
const day=86400000;
const midnight=(s:string)=>new Date(s+'T00:00:00+07:00');
const manage=(a:Actor,b:string)=>allows(a,b,['SUPER_ADMIN','BRANCH_MANAGER']);
function permitted(c:MembershipContract,kind:string,now:Date) {
  if(c.status!=='ACTIVE'||!c.startsAt||c.startsAt>now||!c.endsAt||c.endsAt<=now)
    conflict('CONTRACT_STATE','Gói không còn hiệu lực.');
  if(kind==='FREEZE'?!c.freezeAllowed:!c.transferAllowed) conflict('POLICY','Điều kiện gói không cho phép yêu cầu này.');
}
async function noClash(tx:Tx,c:MembershipContract,range:{start:Date;end:Date}|null,id?:string) {
  const now=new Date();
  const others=await tx.contractChange.findMany({where:{contractId:c.id,id:{not:id},OR:[
    {kind:'TRANSFER',state:'PENDING'}, {kind:'FREEZE',state:{in:['APPROVED','PENDING']},endsAt:{gt:range?.start || now},...(range?{startsAt:{lt:range.end}}:{})}
  ]},select:{id:true}});
  if(others.length) conflict('CHANGE_CONFLICT','Gói có yêu cầu chuyển nhượng hoặc khoảng bảo lưu xung đột.');
}
async function noBookings(tx:Tx,c:MembershipContract,range:{start:Date;end:Date}|null) {
  const window=range?{startsAt:{lt:range.end},endsAt:{gt:range.start}}:{endsAt:{gt:new Date()}};
  const pt=await tx.ptBooking.findFirst({where:{contractId:c.id,status:{in:['BOOKED','AWAITING_MEMBER_CONFIRMATION']},...(range?window:{})}});
  if(pt) conflict('BOOKING_CONFLICT','Cần xử lý buổi PT liên quan trước khi duyệt.');
  if(!c.groupAccess)return;
  const classes=await tx.classBooking.findMany({where:{memberId:c.memberId,OR:[{status:'BOOKED'},{status:'OFFERED',offerUntil:{gt:new Date()}}],session:{...window,cancelledAt:null,...(c.chain?{}:{branchId:c.branchId})}},include:{session:true}});
  for(const {session} of classes) {
    if(!await tx.membershipContract.count({where:{id:{not:c.id},memberId:c.memberId,groupAccess:true,...validAccess(session.branchId,session.startsAt,session.endsAt)}}))
      conflict('BOOKING_CONFLICT','Cần xử lý lịch lớp đang dùng quyền của gói trước khi duyệt.');
  }
}

@Injectable()
export class ChangesService {
  constructor(private db:Database){}
  async list(a:Actor,branchId:string) {
    const own=a.profile?.id;
    if(!manage(a,branchId)&&(!own || a.profile?.branchId!==branchId))return forbidden();
    const rows=await this.db.contractChange.findMany({where:{contract:{branchId},...(manage(a,branchId)?{}:{OR:[{contract:{memberId:own}},{recipientId:own}]})},include:{contract:{select:{planName:true,member:{select:{user:{select:{name:true}}}}}}},orderBy:{createdAt:'desc'}});
    const recipients=await this.db.memberProfile.findMany({where:{id:{in:rows.flatMap(r=>r.recipientId?[r.recipientId]:[])}},select:{id:true,user:{select:{name:true}}}});
    const reviewers=await this.db.user.findMany({where:{id:{in:rows.flatMap(r=>r.reviewerId?[r.reviewerId]:[])}},select:{id:true,name:true}});
    return rows.map(r=>({...r,recipientName:recipients.find(p=>p.id===r.recipientId)?.user.name,reviewerName:reviewers.find(p=>p.id===r.reviewerId)?.name}));
  }
  async submit(a:Actor,body:unknown) {
    const owner=member(a), input=request.parse(body);
    return this.db.$transaction(async tx=>{
      await lock(tx,'contract:'+input.contractId,'member:'+owner.id);
      const c=await tx.membershipContract.findFirst({where:{id:input.contractId,memberId:owner.id}});
      if(!c)return missing();
      const now=new Date();
      permitted(c,input.kind,now);
      let startsAt:Date|null=null,endsAt:Date|null=null,recipientId:string|null=null;
      if(input.kind==='FREEZE'){
        startsAt=midnight(input.start);endsAt=new Date(+midnight(input.end)+day);
        const today=midnight(new Date(+now+7*3600000).toISOString().slice(0,10));
        if(startsAt<today || endsAt<=startsAt || (+endsAt-+startsAt)/day>30 || startsAt>=c.endsAt!)
          conflict('INVALID_DATES','Chọn từ hôm nay, tối đa 30 ngày, bắt đầu trước khi gói hết hạn.');
      }else{
        const dest=await tx.memberProfile.findFirst({where:{branchId:c.branchId,user:{enabled:true,email:input.recipientEmail,roles:{some:{branchId:c.branchId,role:'MEMBER'}}}}});
        if(!dest || dest.id===owner.id)return conflict('RECIPIENT','Người nhận cần là hội viên khác đang hoạt động cùng chi nhánh.');
        recipientId=dest.id;
      }
      await noClash(tx,c,startsAt&&endsAt?{start:startsAt,end:endsAt}:null);
      const row=await tx.contractChange.create({data:{kind:input.kind,contractId:c.id,reason:input.reason,startsAt,endsAt,recipientId}});
      await audit(tx,a,c.branchId,'CHANGE_REQUESTED',row.id);
      return row;
    });
  }
  async accept(a:Actor,id:string) {
    const recipient=member(a);
    return this.db.$transaction(async tx=>{
      const row=await tx.contractChange.findUnique({where:{id},include:{contract:true}});
      if(!row || row.recipientId!==recipient.id)return missing();
      const ok=await tx.contractChange.updateMany({where:{id,state:'PENDING',acceptedAt:null},data:{acceptedAt:new Date()}});
      if(!ok.count)return conflict('CHANGE_STATE','Yêu cầu đã được xử lý.');
      await audit(tx,a,row.contract.branchId,'TRANSFER_ACCEPTED',id);
      return {ok:true};
    });
  }
  async decide(a:Actor,id:string,body:unknown) {
    const input=z.object({approve:z.boolean(),reason}).parse(body);
    return this.db.$transaction(async tx=>{
      const first=await tx.contractChange.findUnique({where:{id},include:{contract:true}});
      if(!first || !manage(a,first.contract.branchId))return forbidden();
      await lock(tx,'contract:'+first.contractId,'member:'+first.contract.memberId,...(first.recipientId?['member:'+first.recipientId]:[]));
      const r=await tx.contractChange.findUniqueOrThrow({where:{id},include:{contract:true}});
      if(r.state!=='PENDING')return conflict('CHANGE_STATE','Yêu cầu đã được xử lý.');
      const c=r.contract,now=new Date();
      let successorId:string|null=null;
      if(input.approve){
        permitted(c,r.kind,now);
        const range=r.startsAt&&r.endsAt?{start:r.startsAt,end:r.endsAt}:null;
        await noClash(tx,c,range,id);
        await noBookings(tx,c,range);
        if(range){
          const today=midnight(new Date(+now+7*3600000).toISOString().slice(0,10));
          if(range.start<today || range.start>=c.endsAt!)return conflict('INVALID_DATES','Ngày bắt đầu bảo lưu đã qua hoặc ngoài hạn gói.');
          await tx.membershipContract.update({where:{id:c.id},data:{endsAt:new Date(+c.endsAt! + (+range.end-+range.start))}});
        }else{
          if(!r.acceptedAt || !r.recipientId)return conflict('NOT_ACCEPTED','Người nhận cần xác nhận chuyển nhượng.');
          const eligible=await tx.memberProfile.count({where:{id:r.recipientId,branchId:c.branchId,user:{enabled:true,roles:{some:{role:'MEMBER',branchId:c.branchId}}}}});
          if(!eligible)return conflict('RECIPIENT','Người nhận không còn đủ điều kiện.');
          const next=await tx.membershipContract.create({data:{memberId:r.recipientId,branchId:c.branchId,planId:c.planId,planName:c.planName,kind:c.kind,total:c.remaining,remaining:c.remaining,months:c.months,price:c.price,currency:c.currency,doorAccess:c.doorAccess,groupAccess:c.groupAccess,chain:c.chain,freezeAllowed:c.freezeAllowed,transferAllowed:c.transferAllowed,status:'ACTIVE',startsAt:now,endsAt:c.endsAt}});
          successorId=next.id;
          await tx.membershipContract.update({where:{id:c.id},data:{status:'TRANSFERRED',remaining:0}});
        }
      }
      const state=input.approve?'APPROVED':'REJECTED';
      await audit(tx,a,c.branchId,'CHANGE_'+state,id);
      return tx.contractChange.update({where:{id},data:{state,successorId,decisionReason:input.reason,reviewedAt:now,reviewerId:a.id}});
    });
  }
}
@Controller('changes')
@UseGuards(SessionGuard)
export class ChangesController {
  constructor(private changes:ChangesService){}
  @Get() list(@Req() r:ApiRequest,@Query('branchId') branch:string){return this.changes.list(r.actor,z.uuid().parse(branch));}
  @Post() submit(@Req() r:ApiRequest,@Body() b:unknown){return this.changes.submit(r.actor,b);}
  @Post(':id/accept') accept(@Req() r:ApiRequest,@Param('id') id:string){return this.changes.accept(r.actor,z.uuid().parse(id));}
  @Post(':id/decision') decide(@Req() r:ApiRequest,@Param('id') id:string,@Body() b:unknown){return this.changes.decide(r.actor,z.uuid().parse(id),b);}
}
