import { Body, Controller, HttpCode, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import PDFDocument from 'pdfkit';
import { SessionGuard } from './auth';
import { Database } from './db';
import { type ApiRequest, allows, missing, staff } from './http';
import { ReportsController } from './reports';

type Cell=string|number;
const vnd=(n:number)=>new Intl.NumberFormat('vi-VN').format(n)+' đ';
const time=(d:Date|null)=>d?new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(d):'Chưa kích hoạt';
async function pdf(title:string,subtitle:string,rows:Cell[][]){
  const doc=new PDFDocument({size:'A4',margin:48,info:{Title:title}});
  const chunks:Buffer[]=[];
  const done=new Promise<Buffer>((resolve,reject)=>{doc.on('data',(x:Buffer)=>chunks.push(x));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);});
  const font=require.resolve('@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf');
  doc.font(font).fillColor('#244951').fontSize(12).text('NHỊP CLUB  /  QUẢN LÝ PHÒNG TẬP').moveDown();
  doc.fontSize(23).fillColor('#182b2c').text(title).moveDown(.4);
  doc.fontSize(11).fillColor('#425b60').text(subtitle).moveDown(1.3);
  for(const row of rows) doc.fillColor('#182b2c').text(row.join('   ·   ')).moveDown(.45);
  doc.end();return done;
}
async function excel(rows:Cell[][]){
  const {default:writeExcelFile}=await import('write-excel-file/node');
  const sheet=rows.map((r,i)=>r.map(value=>i===0?{value,fontWeight:'bold' as const,textColor:'#FFFFFF',backgroundColor:'#244951'}:value));
  return await writeExcelFile(sheet).toBuffer();
}
function sendFile(res:Response,data:Buffer,ext:'pdf'|'xlsx',filename:string){
  res.setHeader('Content-Type',ext==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition','attachment; filename="'+filename+'.'+ext+'"');
  res.send(data);
}
@Controller('documents')
@UseGuards(SessionGuard)
export class ExportsController{
  constructor(private readonly db:Database){}
  @Post('contracts/:id') @HttpCode(200) async contract(@Req() req:ApiRequest,@Param('id') raw:string,@Res() res:Response){
    const id=z.uuid().parse(raw);
    const c=await this.db.membershipContract.findUnique({where:{id},include:{branch:{select:{name:true}},member:{select:{user:{select:{name:true}}}},payment:{include:{refund:true}},receivedFrom:{select:{id:true}}}});
    if(!c || !(req.actor.profile?.id===c.memberId || allows(req.actor,c.branchId,staff)))return missing();
    const rows=[
      ['Mã hồ sơ',c.id],['Hội viên',c.member.user.name],['Chi nhánh',c.branch.name],['Gói đăng ký',c.planName],
      ['Giá gói',vnd(c.price)],['Vào cửa',c.doorAccess?'Có':'Không'],['Lớp nhóm',c.groupAccess?'Có':'Không'],
      ['Buổi PT theo hợp đồng',c.total],['Thời hạn từ',time(c.startsAt)],['Đến',time(c.endsAt)],
      ['Thanh toán',c.payment?.refund?'Đã hoàn (mô phỏng)':c.payment?'Đã thu (mô phỏng)':c.receivedFrom?'Gói nhận qua chuyển nhượng':'Chưa thu']
    ];
    sendFile(res,await pdf('Thông tin hợp đồng gói tập','Bản in hồ sơ từ hệ thống. Không phải hóa đơn hay hợp đồng có chữ ký.',rows),'pdf','nhip-club-hop-dong-'+id);
  }
  @Post('branch-report/:format') @HttpCode(200) async report(@Req() req:ApiRequest,@Param('format') format:string,@Body() raw:unknown,@Res() res:Response){
    const kind=z.enum(['pdf','xlsx']).parse(format);
    const r=await new ReportsController(this.db).branch(req,raw);
    const rows:Cell[][]=[['Báo cáo chi nhánh',r.branch],['Từ ngày',r.from],['Đến ngày',r.to],
      ['Hội viên đủ quyền vào cửa hiện tại',r.activeMembers],['Gói sắp hết hạn trong 7 ngày',r.expiringContracts],
      ['Thu mô phỏng (VND)',r.collectedVnd],['Hoàn mô phỏng (VND)',r.refundedVnd],['Thu ròng (VND)',r.netVnd],
      ['Gia hạn trong 30 ngày',r.renewedContracts+'/'+r.eligibleRenewals],['Lượt check-in thành công',r.visits],
      ['Giờ Việt Nam','Lượt check-in'],...r.perHour.map(x=>[String(x.hour).padStart(2,'0')+':00',x.count])];
    sendFile(res,kind==='pdf'?await pdf('Báo cáo chi nhánh',r.from+' đến '+r.to+' · giờ Việt Nam',rows):await excel(rows),kind,'nhip-club-bao-cao-'+r.from+'_'+r.to);
  }
}
