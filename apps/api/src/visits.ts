import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { Database, lock } from './db';
import { digest } from './auth';
import { Actor, conflict, member, requireRoles, staff } from './http';
import { validAccess } from './club';
import { Reminders } from './notifications';

@Injectable()
export class Visits {
  constructor(private db:Database,private reminders:Reminders) {}
  async issue(actor:Actor) {
    const memberId=member(actor).id;
    return this.db.$transaction(async tx=>{
      await lock(tx,'qr:'+memberId);
      const now=new Date(), expiresAt=new Date(now.getTime()+30000);
      const token=randomBytes(32).toString('base64url');
      await tx.checkInToken.updateMany({where:{memberId,usedAt:null,expiresAt:{gt:now}},data:{expiresAt:now}});
      await tx.checkInToken.create({data:{memberId,digest:digest(token),expiresAt}});
      return {token,expiresAt,serverTime:now};
    });
  }
  async scan(actor:Actor,body:unknown) {
    const {token,branchId}=z.object({token:z.string().min(1).max(200),branchId:z.uuid()}).parse(body);
    requireRoles(actor,branchId,staff);
    const result = await this.db.$transaction(async tx=>{
      const hashed=digest(token);
      const lookup=await tx.checkInToken.findUnique({where:{digest:hashed},select:{memberId:true}});
      if (lookup) await lock(tx,'qr:'+lookup.memberId,'member:'+lookup.memberId);
      const row=await tx.checkInToken.findUnique({where:{digest:hashed},include:{member:{include:{user:{select:{name:true,enabled:true}}}}}});
      const now=new Date();
      let reason='ACCEPTED';
      if (!row || !row.member.user.enabled) reason='INVALID_QR';
      else if (row.usedAt) reason='USED_QR';
      else if (row.expiresAt<=now) reason='EXPIRED_QR';
      else if (!await tx.membershipContract.findFirst({where:{memberId:row.memberId,doorAccess:true,...validAccess(branchId,now)}})) reason='NO_ACCESS';
      const accepted=reason==='ACCEPTED' && !!row;
      if (accepted) await tx.checkInToken.update({where:{id:row.id},data:{usedAt:now}});
      await tx.checkInLog.create({data:{actorId:actor.id,branchId,memberId:accepted ? row.memberId : null,accepted,reason}});
      return {accepted,reason,name:accepted ? row.member.user.name : undefined,photoPath:accepted ? row.member.photoPath : undefined};
    });
    if (!result.accepted) {
      const messages:Record<string,string>={USED_QR:'Mã đã dùng.',EXPIRED_QR:'Mã đã hết hạn.',NO_ACCESS:'Gói tập không có quyền vào cửa tại cơ sở này.'};
      return conflict(result.reason,messages[result.reason] || 'Mã QR không hợp lệ.');
    }
    this.reminders.counterChanged(branchId);
    return result;
  }
}
