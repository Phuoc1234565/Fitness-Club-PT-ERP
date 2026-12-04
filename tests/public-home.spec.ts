import { expect,test } from '@playwright/test';

test('Khách xem bảng giá trên mobile và vào cổng hội viên riêng',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Tập theo nhịp của bạn.'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Vé gym 1 ngày'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Sinh viên'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Thẻ tập · 1 tháng'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('article').filter({hasText:'Vé gym 1 ngày'}).getByRole('link',{name:'Đăng ký tại quầy'}).click();
  await expect(page.locator('#chi-nhanh').getByText('Vé gym 1 ngày',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:/Đăng nhập hội viên/}).click();
  await page.getByLabel('Email').fill('member@club.example');
  await page.getByLabel('Mật khẩu').fill(process.env.DEMO_PASSWORD!);
  await page.getByRole('button',{name:'Đăng nhập'}).click();
  await expect(page).toHaveURL(/\/tong-quan$/);
  await expect(page.getByRole('link',{name:'Mã QR',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Mã QR',exact:true}).click();
  await expect(page.getByRole('img',{name:'Mã QR vào cửa'})).toBeVisible();
});
