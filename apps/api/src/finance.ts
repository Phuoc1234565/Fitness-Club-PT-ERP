import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { SessionGuard } from './auth';

import { demo } from './config';
import { Database, lock, type Tx } from './db';
import { type ApiRequest, allows, missing, conflict, forbidden } from './http';

const managers=['BRANCH_MANAGER','SUPER_ADMIN'] as const;
const period=z.object({branchId:z.uuid(),month:z.string().regex(/^(20\d{2})-(0[1-9]|1[0-2])$/)});
export const monthVN=(at:Date)=>new Date(+at+25200000).toISOString().slice(0,7);
function bounds(month:string){
  const start=new Date(month+'-01T00:00:00+07:00');
  const next=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),1)-25200000);
  return {gte:start,lt:next};
}
const FIRST_TIER=10_000_000n;
export function saleFee(previous:bigint, gross:number){
  const value=BigInt(gross), low=previous>=FIRST_TIER?0n:(FIRST_TIER-previous<value?FIRST_TIER-previous:value);
  return Number((low*3n+(value-low)*5n)/100n);
}
export async function recordSale(tx:Tx, branchId:string, payment:{id:string;actorId:string;amount:number;currency:string;createdAt:Date}){
  if(payment.currency!=='VND')return;
  const range=bounds(monthVN(payment.createdAt));
  const prior=await tx.$queryRaw<[{gross:bigint}]>`SELECT COALESCE(sum(gross),0)::bigint AS gross FROM "SaleCommission" WHERE "branchId"=${branchId} AND "salespersonId"=${payment.actorId} AND adjustment=false AND "createdAt">=${range.gte} AND "createdAt"<${range.lt}`;
  await tx.saleCommission.create({data:{paymentId:payment.id,branchId,salespersonId:payment.actorId,gross:payment.amount,amount:saleFee(prior[0].gross,payment.amount),rule:'VND:MONTHLY_GROSS:10M@3%;REST@5%;FLOOR:v1',createdAt:payment.createdAt}});
}

@Controller('finance')
@UseGuards(SessionGuard)
export class FinanceController {
  constructor(private readonly db:Database){}
  @Post('refunds/:id') async refund(@Req() req:ApiRequest,@Param('id') rawId:string,@Body() raw:unknown){
    if(!demo())return forbidden();
    const id=z.uuid().parse(rawId);
    const {reason}=z.object({reason:z.string().trim().min(5).max(300)}).parse(raw);
    return this.db.$transaction(async tx=>{
      const target=await tx.membershipContract.findUnique({where:{id}});
      if(!target||!allows(req.actor,target.branchId,[...managers]))return missing();
      await lock(tx,'contract:'+id,'finance:'+target.branchId,'member:'+target.memberId);
      const c=await tx.membershipContract.findUnique({where:{id},include:{payment:{include:{refund:true,commissions:true}}}});
      if(!c?.payment || c.payment.provider!=='DEMO')return missing();
      if(c.payment.refund)return c.payment.refund;
      const now=new Date();
      if(c.status!=='ACTIVE'|| !c.startsAt || !c.endsAt || +c.endsAt<=+now || +now-+c.startsAt>=86400000 || c.remaining!==c.total)return conflict('REFUND_STATE','Chỉ hoàn toàn bộ gói demo còn hiệu lực, chưa dùng, đã thu trong 24 giờ.');
      const [visits,classes,pt,changes]=await Promise.all([
        tx.checkInLog.count({where:{memberId:c.memberId,accepted:true,createdAt:{gte:c.startsAt}}}),
        tx.classBooking.count({where:{memberId:c.memberId,OR:[{status:{in:['BOOKED','OFFERED','WAITLISTED']}},{updatedAt:{gte:c.startsAt}}]}}),
        tx.ptBooking.count({where:{contractId:id}}),tx.contractChange.count({where:{contractId:id}})
      ]);
      if(visits||classes||pt||changes)return conflict('REFUND_USED','Không tự động hoàn: hội viên đã vào cửa, có lịch hoặc đã yêu cầu thay đổi gói.');
      const refund=await tx.paymentRefund.create({data:{paymentId:c.payment.id,amount:c.payment.amount,actorId:req.actor.id,reason,createdAt:now}});
      const original=c.payment.commissions.find(x=>!x.adjustment);
      if(original)await tx.saleCommission.create({data:{paymentId:c.payment.id,branchId:c.branchId,salespersonId:original.salespersonId,adjustment:true,gross:-original.gross,amount:-original.amount,rule:original.rule,createdAt:now}});
      await tx.membershipContract.update({where:{id},data:{status:'CANCELLED'}});
      await tx.auditLog.create({data:{actorId:req.actor.id,branchId:c.branchId,action:'DEMO_REFUNDED',resourceId:id,reason}});
      return refund;
    });
  }
  @Get('settlements') async list(@Req() req:ApiRequest,@Query('branchId') raw:string){
    const branchId=z.uuid().parse(raw);
    if(!allows(req.actor,branchId,[...managers]))return missing();
    return this.db.settlementPeriod.findMany({where:{branchId},orderBy:{month:'desc'},take:24});
  }
  @Post('settlements') async draft(@Req() req:ApiRequest,@Body() raw:unknown){
    const {branchId,month}=period.parse(raw);
    if(!allows(req.actor,branchId,[...managers]))return missing();
    const range=bounds(month);
    if(+range.lt>Date.now())return conflict('PERIOD_OPEN','Chỉ lập đối soát cho tháng đã kết thúc.');
    return this.db.$transaction(async tx=>{
      await lock(tx,'finance:'+branchId);
      if(!await tx.branch.findUnique({where:{id:branchId},select:{id:true}}))return missing();
      const existing=await tx.settlementPeriod.findUnique({where:{branchId_month:{branchId,month}}});
      if(existing)return existing;
      const [sales,pt]=await Promise.all([
        tx.$queryRaw<{id:string;name:string;amount:string;count:number}[]>`SELECT u.id,u.name,sum(s.amount)::text AS amount,count(*)::int AS count FROM "SaleCommission" s JOIN "User" u ON u.id=s."salespersonId" WHERE s."branchId"=${branchId} AND s."createdAt">=${range.gte} AND s."createdAt"<${range.lt} GROUP BY u.id,u.name ORDER BY u.name,u.id`,
        tx.$queryRaw<{id:string;name:string;amount:string;count:number}[]>`SELECT u.id,u.name,sum(s.amount)::text AS amount,count(*)::int AS count FROM "CommissionEntry" s JOIN "User" u ON u.id=s."trainerId" JOIN "PtBooking" p ON p.id=s."bookingId" WHERE p."branchId"=${branchId} AND s."createdAt">=${range.gte} AND s."createdAt"<${range.lt} GROUP BY u.id,u.name ORDER BY u.name,u.id`
      ]);
      const lines=[...sales.map(x=>({...x,kind:'SALES'})),...pt.map(x=>({...x,kind:'PT'}))];
      const row=await tx.settlementPeriod.create({data:{branchId,month,lines}});
      await tx.auditLog.create({data:{actorId:req.actor.id,branchId,action:'SETTLEMENT_DRAFT',resourceId:row.id}});
      return row;
    });
  }
  @Post('settlements/:id/advance') async advance(@Req() req:ApiRequest,@Param('id') rawId:string,@Body() raw:unknown){
    const id=z.uuid().parse(rawId);
    const {status}=z.object({status:z.enum(['APPROVED','PAID'])}).parse(raw);
    return this.db.$transaction(async tx=>{
      await lock(tx,'settlement:'+id);
      const row=await tx.settlementPeriod.findUnique({where:{id}});
      if(!row||!allows(req.actor,row.branchId,[...managers]))return missing();
      if(row.status===status)return row;
      if((status==='PAID'&&row.status!=='APPROVED')||(status==='APPROVED'&&row.status!=='DRAFT'))return conflict('PERIOD_STATE','Kỳ này không thể chuyển sang trạng thái đã chọn.');
      const saved=await tx.settlementPeriod.update({where:{id},data:{status}});
      await tx.auditLog.create({data:{actorId:req.actor.id,branchId:row.branchId,action:'SETTLEMENT_'+status,resourceId:id}});
      return saved;
    });
  }
}
