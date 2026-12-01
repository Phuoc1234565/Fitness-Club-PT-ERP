import { Body, Controller, Get, Headers, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { PaymentRequest } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { activatePaidContract } from './activation';
import { SessionGuard } from './auth';
import { demo } from './config';
import { Database, lock } from './db';
import { Actor, allows, ApiRequest, conflict, forbidden, missing, staff } from './http';
import { outcome, signature, verify } from './offline-adapter';

function view(r:PaymentRequest) {
  const state = r.state==='PENDING' && +r.expiresAt<=Date.now() ? 'EXPIRED' : r.state;
  return {id:r.id,contractId:r.contractId,amount:r.amount,currency:r.currency,state,expiresAt:r.expiresAt};
}

@Controller()
export class PaymentRequests {
  constructor(private db:Database) {}

  @UseGuards(SessionGuard) @Post('contracts/:id/payment-requests')
  async create(@Req() req:ApiRequest,@Param('id') raw:string) {
    if (!demo()) return forbidden();
    const id=z.uuid().parse(raw);
    return this.db.$transaction(async tx=>{
      await lock(tx,'contract:'+id);
      const contract=await tx.membershipContract.findUnique({where:{id}});
      if (!contract || !allows(req.actor,contract.branchId,staff)) return missing();
      if (contract.status!=='PENDING_PAYMENT' || contract.currency!=='VND') return conflict('CONTRACT_STATE','Cần hợp đồng VND đang chờ thu.');
      const now=new Date();
      await tx.paymentRequest.updateMany({where:{contractId:id,state:'PENDING',expiresAt:{lte:now}},data:{state:'EXPIRED'}});
      const pending=await tx.paymentRequest.findFirst({where:{contractId:id,state:'PENDING'}});
      return view(pending ?? await tx.paymentRequest.create({data:{
        contractId:id,actorId:req.actor.id,amount:contract.price,currency:contract.currency,expiresAt:new Date(+now+15*60_000)
      }}));
    });
  }

  private async scoped(actor:Actor,id:string) {
    const r=await this.db.paymentRequest.findUnique({where:{id:z.uuid().parse(id)},include:{contract:true}});
    if (!r || !allows(actor,r.contract.branchId,staff)) return missing();
    return r;
  }

  @UseGuards(SessionGuard) @Get('payment-requests/:id')
  async status(@Req() req:ApiRequest,@Param('id') id:string) {
    return view(await this.scoped(req.actor,id));
  }

  @UseGuards(SessionGuard) @Post('payment-requests/:id/simulate')
  async simulate(@Req() req:ApiRequest,@Param('id') id:string,@Body() raw:unknown) {
    if (!demo()) return forbidden();
    const r=await this.scoped(req.actor,id);
    const result=z.strictObject({outcome}).parse(raw);
    const notice={eventId:randomUUID(),requestId:r.id,transactionId:r.transactionId,contractId:r.contractId,
      amount:r.amount,currency:r.currency,outcome:result.outcome};
    return this.receive(notice,signature(notice));
  }

  @Post('offline/notifications')
  async receive(@Body() raw:unknown,@Headers('x-offline-signature') header:unknown) {
    const n=verify(raw,header);
    return this.db.$transaction(async tx=>{
      const target=await tx.paymentRequest.findUnique({where:{id:n.requestId},select:{contractId:true,contract:{select:{branchId:true}}}});
      if (!target) return missing();
      await lock(tx,'contract:'+target.contractId,'finance:'+target.contract.branchId);
      const r=await tx.paymentRequest.findUniqueOrThrow({where:{id:n.requestId},include:{contract:true}});
      if (r.transactionId!==n.transactionId || r.contractId!==n.contractId || r.amount!==n.amount ||
          r.currency!==n.currency || r.contract.price!==n.amount || r.contract.currency!==n.currency)
        return conflict('PAYMENT_MISMATCH','Thông báo không khớp yêu cầu thanh toán.');
      const existing=await tx.paymentEvent.findUnique({where:{id:n.eventId}});
      if (existing) {
        if (existing.requestId!==r.id || existing.outcome!==n.outcome) return conflict('EVENT_MISMATCH','Mã sự kiện đã được sử dụng.');
        return view(r);
      }
      await tx.paymentEvent.create({data:{id:n.eventId,requestId:r.id,outcome:n.outcome}});
      if (r.state!=='PENDING') return view(r);
      const state=+r.expiresAt<=Date.now()?'EXPIRED':n.outcome;
      if (state==='PAID') await activatePaidContract(tx,r.contract,r.actorId,'OFFLINE');
      return view(await tx.paymentRequest.update({where:{id:r.id},data:{state}}));
    });
  }
}
