import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma, Role } from '@prisma/client';
import { ZodError } from 'zod';

export type Actor = { id: string; name: string; email: string; roles: {branchId:string; role:Role}[]; profile: {id:string;branchId:string}|null };
export interface ApiRequest extends Request { actor: Actor; requestId: string }
export function fail(status: number, code: string, message: string): never {
  throw new HttpException({code,message}, status);
}
export const forbidden = () => fail(403,'FORBIDDEN','Bạn không có quyền thực hiện thao tác này.');
export const missing = () => fail(404,'NOT_FOUND','Không tìm thấy dữ liệu trong phạm vi của bạn.');
export const conflict = (code: string, message: string) => fail(409,code,message);
export const staff: Role[] = ['SUPER_ADMIN','BRANCH_MANAGER','SALES'];
export function allows(actor: Actor, branch: string, roles: Role[]) {
  return actor.roles.some(r => roles.includes(r.role) && (r.branchId === branch || r.role === 'SUPER_ADMIN'));
}
export function requireRoles(actor: Actor, branch: string, roles: Role[]) {
  if (!allows(actor,branch,roles)) forbidden();
}
export function member(actor: Actor) {
  if (!actor.profile || !actor.roles.some(r => r.role === 'MEMBER' && r.branchId === actor.profile?.branchId)) return forbidden();
  return actor.profile;
}
@Catch()
export class Errors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const req = host.switchToHttp().getRequest<ApiRequest>();
    const res = host.switchToHttp().getResponse<Response>();
    let status = 500;
    let detail: object = {code:'INTERNAL',message:'Có lỗi hệ thống. Vui lòng thử lại.'};
    if (error instanceof HttpException) {
      status = error.getStatus();
      const body = error.getResponse();
      detail = typeof body === 'object' ? {code:'HTTP_' + status,...body} : {code:'HTTP_' + status,message:body};
    } else if (error instanceof ZodError) {
      status = 400; detail = {code:'INVALID_INPUT',message:'Thông tin nhập chưa hợp lệ.'};
    } else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      status = 409; detail = {code:'DUPLICATE',message:'Dữ liệu này đã tồn tại.'};
    }
    if (status === 500) console.error('Lỗi xử lý', req.requestId, error instanceof Error ? error.name : 'Unknown');
    res.status(status).json({...detail,requestId:req.requestId});
  }
}
