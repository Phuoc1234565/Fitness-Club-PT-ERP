import { expect,test,type Page } from '@playwright/test';

async function login(page:Page,alias:string){
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(alias+'@club.example');
  await page.getByLabel('Mật khẩu').fill(process.env.DEMO_PASSWORD!);
  await page.getByRole('button',{name:'Đăng nhập'}).click();
  await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
}
test('Quản lý tải báo cáo và chốt kỳ, hội viên có hộp thông báo riêng',async({browser})=>{
  const manager=await browser.newPage({baseURL:process.env.WEB_ORIGIN,acceptDownloads:true});
  const member=await browser.newPage({baseURL:process.env.WEB_ORIGIN,viewport:{width:390,height:844}});
  try{
    await login(manager,'manager');
    await manager.getByRole('link',{name:'Báo cáo chi nhánh'}).click();
    for(const [label,ext] of [['Tải Excel','xlsx'],['Tải PDF','pdf']]){
      const [file]=await Promise.all([manager.waitForEvent('download'),manager.getByRole('button',{name:label,exact:true}).click()]);
      expect(file.suggestedFilename().endsWith('.'+ext)).toBeTruthy();
      expect(await file.failure()).toBeNull();
    }
    await manager.getByRole('link',{name:'Đối soát',exact:true}).click();
    await manager.getByRole('button',{name:'Lập kỳ đối soát'}).click();
    await manager.getByRole('button',{name:'Duyệt kỳ'}).click();
    await manager.getByRole('button',{name:'Ghi nhận đã chi'}).click();
    await expect(manager.getByRole('heading',{name:/Đã ghi chi trả/})).toBeVisible();
    await login(member,'member');
    await member.getByRole('link',{name:'Thông báo',exact:true}).click();
    await expect(member.getByText('Chưa có thông báo.')).toBeVisible();
    await expect(member.getByRole('link',{name:'Đối soát',exact:true})).toHaveCount(0);
  }finally{await Promise.all([manager.close(),member.close()])}
});
