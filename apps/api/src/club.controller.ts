import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { Limits, SessionGuard } from './auth';
import { ApiRequest } from './http';
import { ClubService } from './club';
import { Schedule } from './schedule';
import { Visits } from './visits';

@Controller()
@UseGuards(SessionGuard)
export class ClubController {
  constructor(private club:ClubService,private visits:Visits,private schedule:Schedule,private limits:Limits) {}
  @Get('branches') branches(@Req() req:ApiRequest) { return this.club.branches(req.actor); }
  @Get('workspace') workspace(@Req() req:ApiRequest,@Query('branchId') branch:string) { return this.club.workspace(req.actor,z.uuid().parse(branch)); }
  @Post('members') createMember(@Req() req:ApiRequest,@Body() body:unknown) { return this.club.createMember(req.actor,body,req.requestId); }
  @Post('plans') plan(@Req() req:ApiRequest,@Body() body:unknown) { return this.club.createPlan(req.actor,body); }
  @Post('contracts') sell(@Req() req:ApiRequest,@Body() body:unknown) { return this.club.sell(req.actor,body); }
  @Post('contracts/:id/payments') pay(@Req() req:ApiRequest,@Param('id') id:string) { return this.club.pay(req.actor,z.uuid().parse(id)); }
  @Post('check-in/tokens') issue(@Req() req:ApiRequest) {
    this.limits.take('qr:'+req.actor.id,12);
    return this.visits.issue(req.actor);
  }
  @Post('check-in/scan') scan(@Req() req:ApiRequest,@Body() body:unknown) { return this.visits.scan(req.actor,body); }
  @Post('pt/bookings') book(@Req() req:ApiRequest,@Body() body:unknown) {
    this.limits.take('pt:'+req.actor.id,30);
    return this.schedule.book(req.actor,body);
  }
  @Post('pt/bookings/:id/trainer-complete') taught(@Req() req:ApiRequest,@Param('id') id:string) { return this.schedule.mark(req.actor,z.uuid().parse(id),false); }
  @Post('pt/bookings/:id/demo-complete') simulate(@Req() req:ApiRequest,@Param('id') id:string) { return this.schedule.mark(req.actor,z.uuid().parse(id),true); }
  @Post('pt/bookings/:id/member-confirm') confirm(@Req() req:ApiRequest,@Param('id') id:string) { return this.schedule.confirm(req.actor,z.uuid().parse(id)); }
  @Post('classes/:id/bookings') reserve(@Req() req:ApiRequest,@Param('id') id:string) {
    this.limits.take('classes:'+req.actor.id,30);
    return this.schedule.bookClass(req.actor,z.uuid().parse(id));
  }
}
