import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Database } from './db';
import { refreshQueues } from './class-queue';

@Injectable()
export class ClassQueueExpiry implements OnModuleInit, OnModuleDestroy {
  private timer?:ReturnType<typeof setInterval>;
  private running=false;
  private readonly logger=new Logger(ClassQueueExpiry.name);
  constructor(private readonly db:Database){}

  onModuleInit(){
    // Limits latency without a separate Redis worker. Transactions still decide which member may claim.
    this.timer=setInterval(()=>void this.sweep(),15_000);
    this.timer.unref();
  }
  onModuleDestroy(){clearInterval(this.timer)}
  private async sweep(){
    if(this.running)return;
    this.running=true;
    try{
      const rows=await this.db.classBooking.findMany({
        where:{status:'OFFERED',offerUntil:{lte:new Date()}},
        distinct:['classId'],select:{classId:true}
      });
      if(rows.length)await refreshQueues(this.db,rows.map(row=>row.classId));
    }catch{
      this.logger.warn('Không thể kiểm tra suất chờ hết hạn; sẽ thử lại.');
    }finally{
      this.running=false;
    }
  }
}
