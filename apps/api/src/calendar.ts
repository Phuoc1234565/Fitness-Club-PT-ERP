import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { SessionGuard } from './auth';
import { ClubService } from './club';
import { Database } from './db';
import { refreshQueues } from './class-queue';
import { localTime } from './domain';
import { allows, ApiRequest, forbidden, staff } from './http';

const DAY = 86400000;
const HOUR = 3600000;
const name = {select:{id:true,name:true}} as const;
function monday(day:string) {
  const midnight = new Date(day+'T00:00:00+07:00');
  return new Date(+midnight - (localTime(midnight).getUTCDay()+6)%7*DAY);
}

type Interval = {startsAt:Date;endsAt:Date};
function available(from:number,to:number,busy:Interval[]) {
  const free:Interval[]=[];
  let cursor=from;
  for(const b of busy) {
    if (+b.endsAt<=cursor || +b.startsAt>=to) continue;
    if (+b.startsAt-cursor>=HOUR) free.push({startsAt:new Date(cursor),endsAt:b.startsAt});
    cursor=Math.max(cursor,+b.endsAt);
  }
  if(to-cursor>=HOUR)free.push({startsAt:new Date(cursor),endsAt:new Date(to)});
  return free;
}

@Controller('calendar')
@UseGuards(SessionGuard)
export class CalendarController {
  constructor(private db:Database, private club:ClubService) {}

  @Get()
  async week(@Req() req:ApiRequest,@Query() query:unknown) {
    const {week,branchId}=z.object({week:z.iso.date(),branchId:z.uuid()}).parse(query);
    const {actor}=req;
    if(!(await this.club.branches(actor)).some(b=>b.id===branchId))return forbidden();
    const start=monday(week),end=new Date(+start+7*DAY);
    const range={startsAt:{lt:end},endsAt:{gt:start}};
    const team=allows(actor,branchId,staff), coach=allows(actor,branchId,['TRAINER']);
    const owner=actor.profile?.id, selfOnly=coach && !team && !owner;
    const trainerScope=selfOnly?{trainerId:actor.id}:{};
    const queues=await this.db.classSession.findMany({where:{branchId,...trainerScope,...range,
      bookings:{some:{status:{in:['WAITING','OFFERED']}}}},select:{id:true}});
    await refreshQueues(this.db,queues.map(s=>s.id));
    const [sessions,pt,shifts]=await Promise.all([
      this.db.classSession.findMany({where:{branchId,...trainerScope,...range},orderBy:{startsAt:'asc'},
        include:{room:name,trainer:name,bookings:{orderBy:[{queuedAt:'asc'},{id:'asc'}],select:{
          memberId:true,status:true,offerUntil:true,reason:true,member:{select:{user:{select:{name:true}}}}
        }}}}),
      this.db.ptBooking.findMany({where:{branchId,...range,...(team?{}:{OR:[...(coach?[{trainerId:actor.id}]:[]),...(owner?[{memberId:owner}]:[])]})},
        orderBy:{startsAt:'asc'},include:{trainer:name,member:{select:{user:{select:{name:true}}}}}}),
      this.db.trainerAvailability.findMany({where:{branchId,...trainerScope,trainer:{enabled:true,roles:{some:{branchId,role:'TRAINER'}}}},include:{trainer:name}})
    ]);
    const trainerIds=[...new Set(shifts.map(s=>s.trainerId))];
    const where={...range,trainerId:{in:trainerIds}};
    const times={trainerId:true,startsAt:true,endsAt:true} as const;
    const [appointments,classes,leaves,ownPt,ownClasses]=await Promise.all([
      this.db.ptBooking.findMany({where:{...where,status:{notIn:['CANCELLED','NO_SHOW']}},select:times}),
      this.db.classSession.findMany({where:{...where,cancelledAt:null},select:times}),
      this.db.trainerLeave.findMany({where,select:times}),
      owner?this.db.ptBooking.findMany({where:{...range,memberId:owner,status:{notIn:['CANCELLED','NO_SHOW']}},select:times}):[],
      owner?this.db.classBooking.findMany({where:{memberId:owner,OR:[{status:'BOOKED'},{status:'OFFERED',offerUntil:{gt:new Date()}}],session:{...range,cancelledAt:null}},select:{session:{select:times}}}):[]
    ]);
    const blocked=[...appointments,...classes,...leaves];
    const ownBusy=[...ownPt,...ownClasses.map(c=>c.session)];
    const earliest=Math.ceil((Date.now()+1)/60000)*60000;
    const free=[];
    for(let day=0;day<7;day++) {
      const midnight=+start+day*DAY,weekday=(day+1)%7;
      for(const shift of shifts.filter(s=>s.weekday===weekday)) {
        const busy=[...blocked.filter(b=>b.trainerId===shift.trainerId),...ownBusy].sort((a,b)=>+a.startsAt-+b.startsAt);
        for(const window of available(Math.max(midnight+shift.fromMinute*60000,earliest),midnight+shift.toMinute*60000,busy)) {
          free.push({...window,trainerId:shift.trainerId,trainerName:shift.trainer.name});
        }
      }
    }
    return {week:localTime(start).toISOString().slice(0,10),free,
      pt:pt.map(b=>({id:b.id,startsAt:b.startsAt,endsAt:b.endsAt,trainerId:b.trainerId,trainerName:b.trainer.name,
        memberName:b.member.user.name,own:b.memberId===owner,status:b.status})),
      classes:sessions.map(s=>{
        const mine=s.bookings.find(b=>b.memberId===owner);
        const remaining=Math.max(0,s.capacity-s.bookings.filter(b=>b.status==='BOOKED'||b.status==='OFFERED').length);
        const waiting=s.bookings.filter(b=>b.status==='WAITING');
        return {id:s.id,name:s.name,trainerId:s.trainerId,trainerName:s.trainer.name,room:s.room.name,startsAt:s.startsAt,
          endsAt:s.endsAt,capacity:s.capacity,remaining,cancelled:!!s.cancelledAt,status:mine?.status ?? null,
          position:mine?.status==='WAITING'?waiting.findIndex(b=>b.memberId===owner)+1:null,
          offerUntil:mine?.offerUntil,reason:mine?.reason,
          attendees:team || (coach && s.trainerId===actor.id)?s.bookings.filter(b=>b.status==='BOOKED').map(b=>({id:b.memberId,name:b.member.user.name})):[]};
      })
    };
  }
}
