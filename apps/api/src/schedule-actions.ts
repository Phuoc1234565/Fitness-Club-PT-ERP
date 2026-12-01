import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { Limits, SessionGuard } from './auth';
import { ApiRequest } from './http';
import { Schedule } from './schedule';

@Controller()
@UseGuards(SessionGuard)
export class ScheduleActionsController {
  constructor(private schedule:Schedule,private limits:Limits){}
  @Post('classes/:id/action') changeClass(@Req() req:ApiRequest,@Param('id') id:string,@Body() body:unknown){
    this.limits.take('class-action:'+req.actor.id,60);
    return this.schedule.classAction(req.actor,z.uuid().parse(id),body);
  }
  @Post('pt/bookings/:id/action') changePt(@Req() req:ApiRequest,@Param('id') id:string,@Body() body:unknown){
    return this.schedule.ptAction(req.actor,z.uuid().parse(id),body);
  }
}
