import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { SessionGuard } from './auth';
import { validAccess } from './club';
import { Database } from './db';
import { type ApiRequest, allows, fail, missing } from './http';

const filters=z.object({branchId:z.uuid(),from:z.iso.date(),to:z.iso.date()});
const DAY=86400000;

@Controller('reports')
@UseGuards(SessionGuard)
export class ReportsController {
  constructor(private readonly db:Database){}
  @Get('branch') async branch(@Req() req:ApiRequest,@Query() raw:unknown){
    const input=filters.parse(raw),{branchId,from,to}=input;
    if(!allows(req.actor,branchId,['BRANCH_MANAGER','SUPER_ADMIN']))return missing();
    const start=new Date(from+'T00:00:00+07:00'),end=new Date(+new Date(to+'T00:00:00+07:00')+DAY);
    if(+end<=+start || +end-+start>93*DAY)return fail(400,'REPORT_RANGE','Khoảng ngày tối đa 93 ngày.');
    const now=new Date(),renewalCutoff=new Date(+now-30*DAY),paymentRange={gte:start,lt:end};
    const [branch,active,expiring,payment,hours,refunds,renewals]=await Promise.all([
      this.db.branch.findUnique({where:{id:branchId},select:{name:true}}),
      this.db.memberProfile.count({where:{branchId,user:{enabled:true},contracts:{some:{branchId,doorAccess:true,...validAccess(branchId,now)}}}}),
      this.db.membershipContract.count({where:{branchId,doorAccess:true,...validAccess(branchId,now),endsAt:{gt:now,lte:new Date(+now+7*DAY)}}}),
      this.db.$queryRaw<[{count:number;total:string}]>`SELECT count(*)::int AS count, COALESCE(sum(p.amount),0)::text AS total
        FROM "Payment" p JOIN "MembershipContract" c ON c.id=p."contractId"
        WHERE c."branchId"=${branchId} AND p.currency='VND' AND p."createdAt">=${paymentRange.gte} AND p."createdAt"<${paymentRange.lt}`,
      this.db.$queryRaw<{hour:number;count:number}[]>`SELECT extract(hour FROM "createdAt" AT TIME ZONE 'Asia/Ho_Chi_Minh')::int AS hour,count(*)::int AS count
        FROM "CheckInLog" WHERE "branchId"=${branchId} AND accepted=true AND "createdAt">=${start} AND "createdAt"<${end} GROUP BY 1`,
      this.db.$queryRaw<[{total:string}]>`SELECT COALESCE(sum(r.amount),0)::text AS total FROM "PaymentRefund" r
        JOIN "Payment" p ON p.id=r."paymentId" JOIN "MembershipContract" c ON c.id=p."contractId"
        WHERE c."branchId"=${branchId} AND p.currency='VND' AND r."createdAt">=${start} AND r."createdAt"<${end}`,
      this.db.$queryRaw<[{eligible:number;renewed:number}]>`SELECT count(*)::int AS eligible, count(*) FILTER (WHERE EXISTS (
          SELECT 1 FROM "MembershipContract" n JOIN "Payment" np ON np."contractId"=n.id
          LEFT JOIN "PaymentRefund" nr ON nr."paymentId"=np.id
          WHERE n."memberId"=c."memberId" AND n."branchId"=c."branchId" AND n."kind"='TERM' AND n."doorAccess"
          AND nr."paymentId" IS NULL AND np."createdAt">=c."endsAt" AND np."createdAt"<c."endsAt"+interval '30 days'
        ))::int AS renewed FROM "MembershipContract" c
        WHERE c."branchId"=${branchId} AND c."kind"='TERM' AND c."doorAccess" AND c.status IN ('ACTIVE','EXPIRED')
        AND c."endsAt">=${start} AND c."endsAt"<${end} AND c."endsAt"<=${renewalCutoff}`
    ]);
    if(!branch)return missing();
    const perHour=Array.from({length:24},(_,hour)=>({hour,count:hours.find(x=>x.hour===hour)?.count ?? 0}));
    return {branch:branch.name,from,to,activeMembers:active,expiringContracts:expiring,
      collectedVnd:payment[0].total,refundedVnd:refunds[0].total,netVnd:String(BigInt(payment[0].total)-BigInt(refunds[0].total)),eligibleRenewals:renewals[0].eligible,renewedContracts:renewals[0].renewed,paidCount:payment[0].count,visits:perHour.reduce((n,h)=>n+h.count,0),perHour,demo:true};
  }
}
