import { expect,test,type Page } from '@playwright/test';

async function login(page:Page,alias:'member'|'sales') {
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(alias+'@club.example');
  await page.getByLabel('Mật khẩu').fill(process.env.DEMO_PASSWORD!);
  await page.getByRole('button',{name:'Đăng nhập'}).click();
}

test('Cổng hội viên riêng có QR, thẻ gói tập và điều hướng mobile',async({browser})=>{
  for (const width of [1280,390]) {
    const member=await browser.newPage({baseURL:process.env.WEB_ORIGIN,viewport:{width,height:850}});
    try {
      await login(member,'member');
      await expect(member.getByRole('heading',{name:'Gói tập của bạn'})).toBeVisible();
      await expect(member.locator('.shell aside')).toHaveCount(0);
      expect(await member.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if(width===390) await expect(member.getByRole('navigation',{name:'Điều hướng hội viên'})).toHaveCSS('position','fixed');
      await member.getByRole('link',{name:'Mã QR',exact:true}).click();
      await expect(member.getByRole('img',{name:'Mã QR vào cửa'})).toBeVisible();
      await member.getByRole('link',{name:'Gói của tôi',exact:true}).click();
      await expect(member.getByRole('heading',{level:1,name:'Gói của tôi'})).toBeVisible();
      await expect(member.locator('main [role=alert]')).toHaveCount(0);
    }finally{await member.close()}
  }

  const sales=await browser.newPage({baseURL:process.env.WEB_ORIGIN});
  try {
    await login(sales,'sales');
    await expect(sales.getByRole('link',{name:'Hợp đồng',exact:true})).toBeVisible();
    await expect(sales.locator('.shell aside')).toBeVisible();
    await expect(sales.locator('.member-portal')).toHaveCount(0);
  }finally{await sales.close()}
});
