import {test,expect,type Page} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {call,signIn as apiSignIn} from './helpers';
async function signIn(page:Page,alias:string){
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(alias+'@club.example');
  await page.getByLabel('Mật khẩu').fill(process.env.DEMO_PASSWORD!);
  await page.getByRole('button',{name:'Đăng nhập'}).click();
  await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
}
async function photo(page:Page,file:string){
  if(process.env.DEMO_SCREENSHOTS==='true'){
    await mkdir('docs/images',{recursive:true});
    await page.screenshot({path:'docs/images/'+file+'.png',fullPage:true});
  }
}
test('Bán gói, QR, PT và tiền công qua ba tài khoản',async({browser})=>{
  const sales=await browser.newPage({baseURL:process.env.WEB_ORIGIN,viewport:{width:1280,height:840}});
  const member=await browser.newPage({baseURL:process.env.WEB_ORIGIN,viewport:{width:390,height:844}});
  const trainer=await browser.newPage({baseURL:process.env.WEB_ORIGIN});
  try{
    await Promise.all([signIn(sales,'sales'),signIn(member,'member'),signIn(trainer,'trainer')]);
    await member.getByRole('main').getByRole('link',{name:'Gói của tôi',exact:true}).click();
    await expect(member.getByText('Chưa có hợp đồng.')).toBeVisible();
    await sales.getByRole('link',{name:'Hợp đồng',exact:true}).click();
    await sales.getByRole('combobox',{name:'Hội viên',exact:true}).selectOption({label:'Mai Nguyễn'});
    const plan=sales.getByRole('combobox',{name:'Gói tập',exact:true});
    await plan.selectOption(await plan.locator('option').filter({hasText:'PT cá nhân'}).getAttribute('value') as string);
    await sales.getByRole('button',{name:'Lập hợp đồng'}).click();
    await sales.getByRole('button',{name:'Thu tiền mô phỏng'}).click();
    await expect(sales.getByText('Đang hoạt động',{exact:true})).toBeVisible();
    await sales.reload();
    await expect(sales.getByText('Còn 10/10 buổi',{exact:false})).toBeVisible();
    await photo(sales,'hop-dong');
    await sales.getByRole('link',{name:'Quầy check-in'}).click();
    await member.getByRole('link',{name:'QR của tôi'}).click();
    await expect(member.getByRole('img',{name:'Mã QR vào cửa'})).toBeVisible();
    const token=await member.getByLabel('Token thử tại quầy').inputValue();
    const qr=await member.getByRole('img',{name:'Mã QR vào cửa'}).getAttribute('src');
    await sales.evaluate(async src=>{
      const img=new Image();img.src=src;await img.decode();
      const canvas=document.createElement('canvas');canvas.width=canvas.height=320;
      const ctx=canvas.getContext('2d')!;
      ctx.drawImage(img,0,0,320,320);
      const stream=canvas.captureStream(10);
      const timer=setInterval(()=>ctx.drawImage(img,0,0,320,320),100);
      Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>stream});
      window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
    },qr!);
    await sales.getByRole('button',{name:'Mở camera'}).click();
    await expect(sales.getByText('Đã vào cửa · Mai Nguyễn')).toBeVisible();
    await expect(sales.getByRole('img',{name:'Ảnh hội viên để đối chiếu'})).toBeVisible();
    await sales.getByLabel('Token thử tại quầy').fill(token);
    await sales.getByRole('button',{name:'Kiểm tra mã'}).click();
    await expect(sales.getByText('Mã đã dùng.')).toBeVisible();
    await member.goto('/hop-dong');
    await expect(member.getByText('Còn 10/10 buổi',{exact:false})).toBeVisible();
    await member.getByRole('link',{name:'Lịch PT',exact:true}).click();
    const day=new Date();day.setUTCDate(day.getUTCDate()+1);
    await member.getByLabel('Giờ tập (giờ Việt Nam)').fill(day.toISOString().slice(0,10)+'T10:00');
    await member.getByRole('button',{name:'Đặt buổi 60 phút'}).click();
    await expect(member.getByText('Đã giữ một buổi cho lịch PT.')).toBeVisible();
    await member.getByRole('button',{name:'Đặt buổi 60 phút'}).click();
    await expect(member.getByText('Khung giờ này đã có lịch tập.')).toBeVisible();
    await trainer.goto('/lich-pt');
    await trainer.getByRole('button',{name:'Mô phỏng đã dạy'}).click();
    await expect(trainer.getByText('Đã gửi hội viên xác nhận.')).toBeVisible();
    await member.reload();
    await member.getByRole('button',{name:'Xác nhận đã tập'}).click();
    await expect(member.getByText('Đã hoàn tất buổi tập và ghi nhận tiền công.')).toBeVisible();
    const tokenMember=await apiSignIn('member');
    const branchId=(await call('branches',tokenMember)).data[0].id;
    const booking=(await call('workspace?branchId='+branchId,tokenMember)).data.bookings[0];
    expect(booking.status).toBe('COMPLETED');
    expect((await call('pt/bookings/'+booking.id+'/member-confirm',tokenMember,{})).status).toBe(201);
    await member.getByRole('link',{name:'Gói của tôi'}).click();
    await expect(member.getByText('Còn 9/10 buổi',{exact:false})).toBeVisible();
    await photo(member,'goi-hoi-vien');
    expect(await member.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await member.setViewportSize({width:360,height:780});
    expect(await member.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await trainer.goto('/tien-cong');
    await expect(trainer.locator('article, .row').filter({hasText:'150.000'})).toHaveCount(1);
    const manager=await browser.newPage({baseURL:process.env.WEB_ORIGIN});
    try {
      await signIn(manager,'manager');
      await manager.getByRole('link',{name:'Tiền công PT'}).click();
      await expect(manager.locator('.row').filter({hasText:'150.000'})).toHaveCount(1);
    } finally {await manager.close()}
  }finally{await Promise.all([sales.close(),member.close(),trainer.close()])}
});
