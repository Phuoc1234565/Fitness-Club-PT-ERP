import type { MembershipContract } from '@prisma/client';
import type { Tx } from './db';
import { conflict } from './http';
import { dayPassExpiry, expiry } from './domain';
import { recordSale } from './finance';

// Caller holds the contract and branch finance locks until commit.
export async function activatePaidContract(tx:Tx, contract:MembershipContract, actorId:string, provider:'DEMO'|'OFFLINE', now=new Date()) {
  if (contract.status !== 'PENDING_PAYMENT') return conflict('CONTRACT_STATE','Hợp đồng chưa thể thu tiền.');
  const payment = await tx.payment.create({data:{contractId:contract.id,actorId,provider,amount:contract.price,currency:contract.currency,createdAt:now}});
  const sales = await tx.roleAssignment.findFirst({where:{userId:actorId,branchId:contract.branchId,role:'SALES'}});
  if (sales) await recordSale(tx,contract.branchId,payment);
  await tx.membershipContract.update({where:{id:contract.id},data:{
    status:'ACTIVE',startsAt:now,endsAt:contract.kind==='DAY'?dayPassExpiry(now):expiry(now,contract.months)
  }});
  await tx.auditLog.create({data:{actorId,branchId:contract.branchId,resourceId:contract.id,action:'PAYMENT_'+provider,createdAt:now}});
  return payment;
}
