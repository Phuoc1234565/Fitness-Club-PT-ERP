import { Controller, Get, Injectable, OnModuleDestroy, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Server as SocketServer } from 'socket.io';
import type { Server } from 'node:http';
import { Queue, Worker } from 'bullmq';
import { z } from 'zod';
import { actorForAccess, SessionGuard } from './auth';
import { Database } from './db';
import { permitsWebOrigin } from './config';
import { type ApiRequest, allows, missing, staff } from './http';

@Injectable()
export class Reminders implements OnModuleDestroy {
  private io?:SocketServer;
  private timer?:NodeJS.Timeout;
  private queue?:Queue;
  private worker?:Worker;
  private busy=false;
  constructor(private readonly db:Database){}
  attach(server:Server){
    this.io=new SocketServer(server,{
      path:'/api/socket.io',transports:['websocket'],
      allowRequest:(request,done)=>done(null,permitsWebOrigin(request.headers.origin)),
    });
    this.io.use(async(socket,next)=>{
      try{
        const actor=await actorForAccess(this.db,socket.handshake.auth.token);
        if(!actor)return next(new Error('UNAUTHENTICATED'));
        socket.data.userId=actor.id;
        const branchId=socket.handshake.auth.branchId;
        if(branchId!==undefined){
          if(typeof branchId!=='string'||!z.uuid().safeParse(branchId).success||!allows(actor,branchId,staff))return next(new Error('FORBIDDEN'));
          socket.data.branchId=branchId;
        }
        next();
      }catch{next(new Error('UNAUTHENTICATED'))}
    });
    this.io.on('connection',socket=>{
      void socket.join('notifications:'+socket.data.userId);
      if(socket.data.branchId)void socket.join('counter:'+socket.data.branchId);
      // Event is an invalidation hint, never includes notification or personal data.
      const timer=setTimeout(()=>socket.disconnect(),60_000);
      socket.once('disconnect',()=>clearTimeout(timer));
    });
    const url=process.env.REDIS_URL;
    if(url)void this.startQueue(url).catch(()=>{this.poll();console.error('Không thể bật BullMQ, vẫn nhắc lịch bằng PostgreSQL.')});
    else this.poll();
  }
  counterChanged(branchId:string){this.io?.to('counter:'+branchId).emit('visits-changed')}
  private poll(){
    if(this.timer)return;
    const tick=()=>void this.deliver().catch(()=>console.error('Chưa đọc được lịch để nhắc; sẽ thử lại.'));
    tick();this.timer=setInterval(tick,30_000);this.timer.unref();
  }
  private async startQueue(value:string){
    const url=new URL(value);
    if(!['redis:','rediss:'].includes(url.protocol))throw new Error('Invalid Redis scheme');
    const db=Number(url.pathname.slice(1)||'0');
    if(!Number.isSafeInteger(db)||db<0)throw new Error('Invalid Redis database');
    const connection={host:url.hostname,port:Number(url.port||6379),username:decodeURIComponent(url.username)||undefined,
      password:decodeURIComponent(url.password)||undefined,db,...(url.protocol==='rediss:'?{tls:{}}:{})};
    const name='nhip-club-appointment-reminders';
    this.queue=new Queue(name,{connection:{...connection,enableOfflineQueue:false,maxRetriesPerRequest:1},defaultJobOptions:{
      attempts:3,backoff:{type:'exponential',delay:3000},removeOnComplete:25,removeOnFail:50}});
    this.queue.on('error',()=>this.poll());
    this.worker=new Worker(name,()=>this.deliver(),{connection:{...connection,maxRetriesPerRequest:null}});
    this.worker.on('error',()=>this.poll());
    try{
      await this.queue.waitUntilReady();
      await this.queue.upsertJobScheduler('reminders-every-30s',{every:30_000},{name:'deliver'});
    }catch(error){this.poll();throw error}
  }
  async deliver(now=new Date()){
    if(this.busy)return;
    this.busy=true;
    try{
      const startsAt={gt:now,lte:new Date(+now+3600000)};
      const [pt,classes]=await Promise.all([
        this.db.ptBooking.findMany({where:{status:'BOOKED',startsAt,member:{user:{enabled:true}}},select:{id:true,startsAt:true,member:{select:{userId:true}}}}),
        this.db.classBooking.findMany({where:{status:'BOOKED',session:{startsAt,cancelledAt:null},member:{user:{enabled:true}}},select:{id:true,session:{select:{name:true,startsAt:true}},member:{select:{userId:true}}}})
      ]);
      const when=(d:Date)=>new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(d);
      const rows=[
        ...pt.map(x=>({userId:x.member.userId,eventKey:'pt:'+x.id+':'+x.startsAt.toISOString(),title:'Bạn có buổi PT sắp tới',body:'Giờ tập: '+when(x.startsAt)})),
        ...classes.map(x=>({userId:x.member.userId,eventKey:'class:'+x.id+':'+x.session.startsAt.toISOString(),title:'Lớp sắp tới: '+x.session.name,body:'Bắt đầu: '+when(x.session.startsAt)}))
      ];
      for(let i=0;i<rows.length;i+=200){
        const inserted=await this.db.notification.createManyAndReturn({data:rows.slice(i,i+200),skipDuplicates:true,select:{userId:true}});
        for(const userId of new Set(inserted.map(x=>x.userId))) this.io?.to('notifications:'+userId).emit('notifications-changed');
      }
    }finally{this.busy=false}
  }
  async onModuleDestroy(){
    if(this.timer)clearInterval(this.timer);
    await this.worker?.close();
    await this.queue?.close();
    await this.io?.close();
  }
}
@Controller('notifications')
@UseGuards(SessionGuard)
export class NotificationController {
  constructor(private readonly db:Database){}
  @Get() async list(@Req() req:ApiRequest){
    const userId=req.actor.id;
    const [items,unread]=await Promise.all([
      this.db.notification.findMany({where:{userId},orderBy:[{createdAt:'desc'},{id:'desc'}],take:30,select:{id:true,title:true,body:true,readAt:true,createdAt:true}}),
      this.db.notification.count({where:{userId,readAt:null}})
    ]);
    return {items,unread};
  }
  @Post(':id/read') async read(@Req() req:ApiRequest,@Param('id') raw:string){
    const where={id:z.uuid().parse(raw),userId:req.actor.id};
    if(!await this.db.notification.findFirst({where,select:{id:true}}))return missing();
    await this.db.notification.updateMany({where:{...where,readAt:null},data:{readAt:new Date()}});
    return {ok:true};
  }
}
