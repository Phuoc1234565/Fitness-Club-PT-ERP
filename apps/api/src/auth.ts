import { Body, CanActivate, Controller, ExecutionContext, Get, Injectable, Post, Req, Res, UseGuards } from '@nestjs/common';
import { randomBytes, createHash } from 'node:crypto';
import { compare, hashSync } from 'bcryptjs';
import { z } from 'zod';
import type { Response } from 'express';
import { Database, lock, Tx } from './db';
import { ApiRequest, fail } from './http';
import { demo, origin } from './config';

const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export { digest };
const fresh = () => randomBytes(32).toString('base64url');
const selectActor = { id:true,email:true,name:true,enabled:true,roles:{select:{branchId:true,role:true}},profile:{select:{id:true,branchId:true}} } as const;
const unauthorized = () => fail(401,'UNAUTHENTICATED','Vui lòng đăng nhập lại.');
const cookieName = 'club_refresh';
const cookieOptions = () => ({httpOnly:true,secure:origin().startsWith('https://') || process.env.NODE_ENV === 'production',sameSite:'strict' as const,path:'/api/v1/auth'});
const dummyHash = hashSync(fresh(), 10);

@Injectable()
export class Limits {
  private readonly buckets = new Map<string,{count:number; until:number}>();
  take(key:string, max:number, window=60000) {
    const now = Date.now();
    for (const [k,v] of this.buckets) if (v.until <= now) this.buckets.delete(k);
    const entry = this.buckets.get(key) || {count:0,until:now+window};
    this.buckets.set(key,entry);
    if (++entry.count > max) fail(429,'RATE_LIMIT','Bạn thao tác quá nhanh. Vui lòng thử lại sau.');
  }
}
export async function actorForAccess(db:Database,bearer:unknown){
  if(typeof bearer!=='string'|| !/^[A-Za-z0-9_-]{43}$/.test(bearer))return null;
  const row=await db.refreshSession.findUnique({where:{accessDigest:digest(bearer)},include:{user:{select:selectActor}}});
  if(!row||row.revoked||row.usedAt||!row.user.enabled||row.createdAt.getTime()+15*60000<=Date.now()||row.expiresAt.getTime()<=Date.now())return null;
  const {user}=row;
  if(user.profile && !user.roles.some(r=>r.role==='MEMBER' && r.branchId===user.profile?.branchId)){
    return {...user,profile:null};
  }
  return user;
}
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private db: Database) {}
  async canActivate(ctx:ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<ApiRequest>();
    const bearer = req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    const actor=await actorForAccess(this.db,bearer);
    if(!actor)return unauthorized();
    req.actor=actor;
    return true;
  }
}
@Injectable()
export class AuthService {
  constructor(private db: Database) {}
  private async issue(tx:Tx,userId:string,family:string) {
    const refresh = fresh(), accessToken = fresh();
    await tx.refreshSession.create({data:{userId,family,digest:digest(refresh),accessDigest:digest(accessToken),expiresAt:new Date(Date.now()+7*86400000)}});
    return {refresh,accessToken};
  }
  async login(body:unknown,requestId:string) {
    const input = z.object({email:z.email().max(254).transform(v=>v.toLowerCase()),password:z.string().min(1).max(128)}).parse(body);
    const user = await this.db.user.findUnique({where:{email:input.email}});
    const ok = await compare(input.password,user?.passwordHash || dummyHash);
    if (!user?.enabled || !ok) {
      await this.db.auditLog.create({data:{action:'LOGIN_FAILED',outcome:'denied',requestId}});
      fail(401,'BAD_CREDENTIALS','Email hoặc mật khẩu chưa đúng.');
    }
    return this.db.$transaction(tx=>this.issue(tx,user.id,fresh()));
  }
  async rotate(raw:string,logout:boolean,requestId:string) {
    const initial = await this.db.refreshSession.findUnique({where:{digest:digest(raw)},select:{family:true}});
    if (!initial) return null;
    return this.db.$transaction(async tx=>{
      await lock(tx,'refresh:'+initial.family);
      const row = await tx.refreshSession.findUniqueOrThrow({where:{digest:digest(raw)},include:{user:{select:{enabled:true}}}});
      if (logout || row.usedAt || row.revoked || !row.user.enabled || row.expiresAt.getTime() <= Date.now()) {
        const changed=await tx.refreshSession.updateMany({where:{family:row.family,revoked:false},data:{revoked:true}});
        if(changed.count) await tx.auditLog.create({data:{action:'SESSION_REVOKED',resourceId:row.userId,
          reason:logout?'logout':'invalid_session',outcome:'success',requestId}});
        return null;
      }
      await tx.refreshSession.update({where:{id:row.id},data:{usedAt:new Date()}});
      return this.issue(tx,row.userId,row.family);
    });
  }
}
@Controller()
export class AuthController {
  constructor(private auth:AuthService,private limits:Limits) {}
  private cookie(req:ApiRequest) {
    return req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1) || '';
  }
  private send(res:Response, tokens:{refresh:string;accessToken:string}) {
    res.cookie(cookieName,tokens.refresh,{...cookieOptions(),maxAge:7*86400000});
    return {accessToken:tokens.accessToken};
  }
  @Post('auth/login') async login(@Body() body:unknown,@Req() req:ApiRequest,@Res({passthrough:true}) res:Response) {
    this.limits.take('login:'+req.ip,30);
    return this.send(res, await this.auth.login(body,req.requestId));
  }
  @Post('auth/refresh') async refresh(@Req() req:ApiRequest,@Res({passthrough:true}) res:Response) {
    const tokens = await this.auth.rotate(this.cookie(req),false,req.requestId);
    if (!tokens) {res.clearCookie(cookieName,cookieOptions()); return unauthorized();}
    return this.send(res,tokens);
  }
  @Post('auth/logout') async logout(@Req() req:ApiRequest,@Res({passthrough:true}) res:Response) {
    await this.auth.rotate(this.cookie(req),true,req.requestId);
    res.clearCookie(cookieName,cookieOptions());
    return {ok:true};
  }
  @UseGuards(SessionGuard) @Get('me') me(@Req() req:ApiRequest) { return {...req.actor,demo:demo()}; }
}
