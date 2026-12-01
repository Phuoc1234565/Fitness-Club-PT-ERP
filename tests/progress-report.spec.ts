import { expect,test,type Page } from '@playwright/test';

async function login(page:Page,alias:string){
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(alias+'@club.example');
  await page.getByLabel('Mật khẩu').fill(process.env.DEMO_PASSWORD!);
  await page.getByRole('button',{name:'Đăng nhập'}).click();
  await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
}
test('Phân công PT, lưu số đo, hội viên thấy tiến độ và quản lý tải báo cáo',async({browser})=>{
  const opts={baseURL:process.env.WEB_ORIGIN};
  const manager=await browser.newPage(opts);
  const trainer=await browser.newPage(opts);
  const member=await browser.newPage({...opts,viewport:{width:390,height:844}});
  try{
    await login(manager,'manager');
    await manager.getByRole('link',{name:'Phân công PT'}).click();
    await manager.getByLabel('Hội viên').selectOption({label:'Mai Nguyễn'});
    await manager.getByLabel('Huấn luyện viên').selectOption({label:'Khánh Phạm'});
    await manager.getByRole('button',{name:'Lưu phân công'}).click();
    await expect(manager.getByRole('status')).toHaveText('Đã phân công PT.');
    await login(trainer,'trainer');
    await trainer.getByRole('link',{name:'Hồ sơ tập luyện'}).click();
    await trainer.getByLabel('Ngày đo').fill('2026-11-30');
    await trainer.getByLabel('Cân nặng (kg)',{exact:true}).fill('65.4');
    await trainer.getByRole('button',{name:'Lưu lần đo'}).click();
    await expect(trainer.getByRole('status')).toHaveText('Đã lưu lần đo.');
    await login(member,'member');
    await member.getByRole('link',{name:'Tiến độ'}).click();
    await expect(member.getByText('Cân nặng 65,4 kg')).toBeVisible();
    await expect(member.getByRole('button',{name:'Lưu lần đo'})).toHaveCount(0);
    await manager.getByRole('link',{name:'Báo cáo chi nhánh'}).click();
    await expect(manager.getByRole('heading',{name:'Lượt vào cửa theo giờ'})).toBeVisible();
    const download=manager.waitForEvent('download');
    await manager.getByRole('button',{name:'Tải CSV'}).click();
    expect((await download).suggestedFilename()).toMatch(/\.csv$/);
  }finally{await Promise.all([manager.close(),trainer.close(),member.close()])}
});
