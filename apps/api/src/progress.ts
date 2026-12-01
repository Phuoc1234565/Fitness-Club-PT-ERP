import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { SessionGuard } from './auth';
import { audit } from './club';
import { Database, lock } from './db';
import { type Actor, type ApiRequest, allows, forbidden, missing } from './http';

const select=z.object({branchId:z.uuid(),memberId:z.uuid()});
const selectRead=select.extend({memberId:z.uuid().optional()});
const roster=z.object({branchId:z.uuid()});
const assign=select.extend({trainerId:z.uuid(),enabled:z.boolean()});
const measure=select.extend({
  measuredAt:z.iso.date(),weightKg:z.number().positive().max(999),fatPercent:z.number().min(0).max(100).optional(),
  muscleKg:z.number().positive().max(999).optional(),bmi:z.number().positive().max(999).optional(),
  visceralFat:z.number().min(0).max(100).optional()
});
const workout=select.extend({title:z.string().trim().min(2).max(90),exercises:z.array(z.object({
  name:z.string().trim().min(2).max(90),sets:z.int().min(1).max(50),reps:z.int().min(1).max(1000),
  loadKg:z.number().min(0).max(999).optional(),note:z.string().trim().max(250).optional()
})).min(1).max(30)});
const managers=['SUPER_ADMIN','BRANCH_MANAGER'] as const;

@Controller('progress')
@UseGuards(SessionGuard)
export class ProgressController{
  constructor(private readonly db:Database){}
  private async verify(actor:Actor,branchId:string,memberId:string,write=false){
    const own=actor.profile?.id===memberId;
    if(!write && own && actor.profile?.branchId===branchId)return;
    if(!allows(actor,branchId,['TRAINER']))return forbidden();
    const delegated=await this.db.trainerAssignment.findFirst({
      where:{branchId,memberId,trainerId:actor.id,enabled:true,member:{branchId,user:{enabled:true}}},select:{id:true}
    });
    if(!delegated)return forbidden();
  }

  @Get('roster') async roster(@Req() req:ApiRequest,@Query() raw:unknown){
    const {branchId}=roster.parse(raw),actor=req.actor;
    if(allows(actor,branchId,[...managers])){
      const [members,trainers,assignments]=await Promise.all([
        this.db.memberProfile.findMany({where:{branchId,user:{enabled:true}},select:{id:true,user:{select:{name:true}}},orderBy:{user:{name:'asc'}}}),
        this.db.user.findMany({where:{enabled:true,roles:{some:{branchId,role:'TRAINER'}}},select:{id:true,name:true},orderBy:{name:'asc'}}),
        this.db.trainerAssignment.findMany({where:{branchId,enabled:true},select:{id:true,memberId:true,trainerId:true}})
      ]);
      return {members,trainers,assignments};
    }
    if(!allows(actor,branchId,['TRAINER']))return forbidden();
    const assigned=await this.db.trainerAssignment.findMany({where:{branchId,trainerId:actor.id,enabled:true,member:{branchId,user:{enabled:true}}},
      select:{member:{select:{id:true,user:{select:{name:true}}}}}});
    return {members:assigned.map(a=>a.member),trainers:[],assignments:[]};
  }

  @Post('assignments') async changeAssignment(@Req() req:ApiRequest,@Body() raw:unknown){
    const {branchId,memberId,trainerId,enabled}=assign.parse(raw),actor=req.actor;
    if(!allows(actor,branchId,[...managers]))return forbidden();
    return this.db.$transaction(async tx=>{
      await lock(tx,'progress:'+memberId+':'+trainerId);
      const [person,trainer]=await Promise.all([
        tx.memberProfile.findFirst({where:{id:memberId,branchId,user:{enabled:true}},select:{id:true}}),
        tx.user.findFirst({where:{id:trainerId,enabled:true,roles:{some:{branchId,role:'TRAINER'}}},select:{id:true}})
      ]);
      if(!person || !trainer)return missing();
      const row=await tx.trainerAssignment.upsert({where:{branchId_memberId_trainerId:{branchId,memberId,trainerId}},create:{branchId,memberId,trainerId,enabled},update:{enabled},select:{id:true}});
      await audit(tx,actor,branchId,enabled?'TRAINER_ASSIGNED':'TRAINER_UNASSIGNED',row.id);
      return row;
    });
  }

  @Get() async get(@Req() req:ApiRequest,@Query() raw:unknown){
    const {branchId,memberId:requested}=selectRead.parse(raw),actor=req.actor;
    const memberId=requested ?? actor.profile?.id;
    if(!memberId)return forbidden();
    await this.verify(actor,branchId,memberId);
    const [measurements,workouts]=await Promise.all([
      this.db.bodyMeasurement.findMany({where:{branchId,memberId},orderBy:[{measuredAt:'desc'},{createdAt:'desc'}],take:100,
        select:{id:true,measuredAt:true,weightKg:true,fatPercent:true,muscleKg:true,bmi:true,visceralFat:true}}),
      this.db.workoutPlan.findMany({where:{branchId,memberId},orderBy:{createdAt:'desc'},take:30,select:{id:true,createdAt:true,title:true,exercises:true}})
    ]);
    return {measurements,workouts};
  }

  @Post('measurements') async addMeasurement(@Req() req:ApiRequest,@Body() raw:unknown){
    const value=measure.parse(raw);
    const {branchId,memberId}=value, actor=req.actor;
    return this.db.$transaction(async tx=>{
      await lock(tx,'progress:'+memberId+':'+actor.id);
      if(!allows(actor,branchId,['TRAINER']) || !await tx.trainerAssignment.findFirst({where:{branchId,memberId,trainerId:actor.id,enabled:true,member:{branchId,user:{enabled:true}}},select:{id:true}}))return forbidden();
      const row=await tx.bodyMeasurement.create({data:{...value,trainerId:actor.id},select:{id:true}});
      await audit(tx,actor,branchId,'BODY_MEASUREMENT_CREATED',row.id);
      return row;
    });
  }

  @Post('workouts') async addWorkout(@Req() req:ApiRequest,@Body() raw:unknown){
    const value=workout.parse(raw);
    const {branchId,memberId}=value, actor=req.actor;
    return this.db.$transaction(async tx=>{
      await lock(tx,'progress:'+memberId+':'+actor.id);
      if(!allows(actor,branchId,['TRAINER']) || !await tx.trainerAssignment.findFirst({where:{branchId,memberId,trainerId:actor.id,enabled:true,member:{branchId,user:{enabled:true}}},select:{id:true}}))return forbidden();
      const row=await tx.workoutPlan.create({data:{...value,trainerId:actor.id},select:{id:true}});
      await audit(tx,actor,branchId,'WORKOUT_CREATED',row.id);
      return row;
    });
  }
}
