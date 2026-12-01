import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { hash } from 'bcryptjs';
import { Database, lock, Tx } from './db';
import { Actor, allows, conflict, forbidden, missing, requireRoles, staff } from './http';
import { demo } from './config';
import { recordSale } from './finance';
import { effectiveStatus, expiry, heldStatuses, dayPassExpiry } from './domain';

const planInput = z.object({
  branchId:z.uuid(), name:z.string().trim().min(2).max(100), kind:z.enum(['PT','TERM','DAY']),
  sessions:z.int().min(0).max(500), months:z.int().min(0).max(36), price:z.int().min(1).max(2000000000),
  chain:z.boolean(), groupAccess:z.boolean(), doorAccess:z.boolean(),freezeAllowed:z.boolean().default(true),transferAllowed:z.boolean().default(true),publicListing:z.boolean().default(false)
}).refine(p => p.kind==='DAY'?p.sessions===0 && p.months===0 && p.doorAccess && !p.groupAccess && !p.chain && !p.freezeAllowed && !p.transferAllowed : p.months>0 && (p.kind==='TERM'?p.sessions===0:p.sessions>0));
const memberInput=z.object({branchId:z.uuid(), name:z.string().trim().min(2).max(90), email:z.email().max(254).transform(v=>v.toLowerCase()), password:z.string().min(10).max(64).refine(v=>Buffer.byteLength(v,'utf8')<=72)});
const contractInput = z.object({branchId:z.uuid(),memberId:z.uuid(),planId:z.uuid()});

export function audit(tx:Tx, actor:Actor, branchId:string, action:string, resourceId:string) {
  return tx.auditLog.create({data:{actorId:actor.id,branchId,action,resourceId}});
}
export function validAccess(branchId:string, at:Date, until?:Date) {
  return {status:'ACTIVE' as const, startsAt:{lte:at}, endsAt:until?{gte:until}:{gt:at}, OR:[{branchId},{chain:true}],
    changes:{none:{kind:'FREEZE',state:'APPROVED',startsAt:until?{lt:until}:{lte:at},endsAt:{gt:at}}}};
}

@Injectable()
export class ClubService {
  constructor(private db:Database) {}

  async branches(actor:Actor) {
    const chain = actor.profile && await this.db.membershipContract.findFirst({where:{
      memberId:actor.profile.id,chain:true,status:'ACTIVE',endsAt:{gt:new Date()}
    },select:{id:true}});
    const global = chain || actor.roles.some(r=>r.role==='SUPER_ADMIN');
    return this.db.branch.findMany({where:global ? {} : {id:{in:actor.roles.map(r=>r.branchId)}},orderBy:{name:'asc'},select:{id:true,name:true}});
  }

  async workspace(actor:Actor, branchId:string) {
    if (!(await this.branches(actor)).some(b=>b.id===branchId)) return forbidden();
    const team = allows(actor,branchId,staff);
    const coach = allows(actor,branchId,['TRAINER']);
    const owner = actor.profile?.id;
    const manager = allows(actor,branchId,['SUPER_ADMIN','BRANCH_MANAGER']);
    const now = new Date();
    const name = {select:{name:true}} as const;
    const people = {select:{id:true,user:name}} as const;
    const [members, plans, contracts, trainers, bookings, classes, commissions, recentVisits] = await Promise.all([
      team ? this.db.memberProfile.findMany({where:{branchId},select:people.select,orderBy:{user:{name:'asc'}}}) : [],
      team || owner ? this.db.plan.findMany({where:{branchId},orderBy:{name:'asc'}}) : [],
      team || owner ? this.db.membershipContract.findMany({where:team ? {branchId} : {memberId:owner,OR:[{branchId},{chain:true}]},
        include:{changes:{where:{kind:'FREEZE',state:'APPROVED',startsAt:{lte:now},endsAt:{gt:now}},select:{id:true}},member:people,_count:{select:{pt:{where:{status:{in:[...heldStatuses]}}}}}},orderBy:{createdAt:'desc'}}) : [],
      this.db.user.findMany({where:{enabled:true,roles:{some:{branchId,role:'TRAINER'}}},orderBy:[{name:'asc'},{id:'asc'}],select:{id:true,name:true,availability:{where:{branchId},select:{weekday:true,fromMinute:true,toMinute:true}}}}),
      this.db.ptBooking.findMany({where:{branchId,...(team ? {} : coach ? {trainerId:actor.id} : {memberId:owner ?? ''})},
        select:{id:true,startsAt:true,endsAt:true,status:true,trainer:name,member:people},orderBy:{startsAt:'desc'}}),
      this.db.classSession.findMany({where:{branchId,cancelledAt:null,startsAt:{gt:now},...(coach && !team && !owner ? {trainerId:actor.id} : {})},
        include:{room:name,trainer:name,_count:{select:{bookings:{where:{OR:[{status:'BOOKED'},{status:'OFFERED',offerUntil:{gt:now}}]}}}},
          bookings:{where:{memberId:owner ?? '',status:'BOOKED'},select:{id:true}}},orderBy:{startsAt:'asc'}}),
      manager || coach ? this.db.commissionEntry.findMany({where:{booking:{branchId},...(manager ? {} : {trainerId:actor.id})},include:{trainer:name},orderBy:{createdAt:'desc'}}) : [],
      team ? this.db.checkInLog.findMany({where:{branchId,accepted:true},select:{id:true,createdAt:true,member:people},orderBy:{createdAt:'desc'},take:10}) : []
    ]);
    return {members,plans,trainers,bookings,classes,commissions,recentVisits,contracts:contracts.map(c=>({
      ...c,status:c.status==='ACTIVE' && c.changes.length?'FROZEN':effectiveStatus(c,now),held:c._count.pt,available:c.remaining-c._count.pt
    }))};
  }

  async createMember(actor:Actor,raw:unknown){
    const {branchId,name,email,password}=memberInput.parse(raw);
    requireRoles(actor,branchId,staff);
    const passwordHash=await hash(password,12);
    return this.db.$transaction(async tx=>{
      const user=await tx.user.create({data:{name,email,passwordHash}});
      await tx.roleAssignment.create({data:{userId:user.id,branchId,role:'MEMBER'}});
      const attendee=await tx.memberProfile.create({data:{branchId,userId:user.id},select:{id:true,user:{select:{name:true,email:true}}}});
      await audit(tx,actor,branchId,'MEMBER_CREATED',attendee.id);
      return attendee;
    });
  }


  async createPlan(actor:Actor, body:unknown) {
    const data=planInput.parse(body);
    requireRoles(actor,data.branchId,staff);
    return this.db.$transaction(async tx=>{
      const plan=await tx.plan.create({data});
      await audit(tx,actor,data.branchId,'PLAN_CREATED',plan.id);
      return plan;
    });
  }

  async sell(actor:Actor, body:unknown) {
    const input = contractInput.parse(body);
    requireRoles(actor,input.branchId,staff);
    return this.db.$transaction(async tx=>{
      const person = await tx.memberProfile.findFirst({where:{id:input.memberId,branchId:input.branchId,user:{enabled:true}}});
      const plan = await tx.plan.findFirst({where:{id:input.planId,branchId:input.branchId}});
      if (!person || !plan) return missing();
      const contract = await tx.membershipContract.create({data:{...input,planName:plan.name,kind:plan.kind,
        total:plan.sessions,remaining:plan.sessions,months:plan.months,price:plan.price,currency:plan.currency,
        chain:plan.chain,groupAccess:plan.groupAccess,doorAccess:plan.doorAccess,freezeAllowed:plan.freezeAllowed,transferAllowed:plan.transferAllowed}});
      await audit(tx,actor,input.branchId,'CONTRACT_CREATED',contract.id);
      return contract;
    });
  }

  async pay(actor:Actor,id:string) {
    if (!demo()) return forbidden();
    return this.db.$transaction(async tx=>{
      const target=await tx.membershipContract.findUnique({where:{id},select:{branchId:true}});
      if(!target || !allows(actor,target.branchId,staff))return missing();
      await lock(tx,'contract:'+id,'finance:'+target.branchId);
      const c=await tx.membershipContract.findUnique({where:{id}});
      if (!c || !allows(actor,c.branchId,staff)) return missing();
      const existing=await tx.payment.findUnique({where:{contractId:id}});
      if (existing) return existing;
      if (c.status!=='PENDING_PAYMENT') return conflict('CONTRACT_STATE','Hợp đồng chưa thể thu tiền.');
      const now=new Date();
      const payment=await tx.payment.create({data:{contractId:id,actorId:actor.id,amount:c.price,currency:c.currency,createdAt:now}});
      if(actor.roles.some(r=>r.branchId===c.branchId && r.role==='SALES'))await recordSale(tx,c.branchId,payment);
      await tx.membershipContract.update({where:{id},data:{status:'ACTIVE',startsAt:now,endsAt:c.kind==='DAY'?dayPassExpiry(now):expiry(now,c.months)}});
      await audit(tx,actor,c.branchId,'PAYMENT_DEMO',c.id);
      return payment;
    });
  }
}
