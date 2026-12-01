import {test,expect} from '@playwright/test';
test('Đăng nhập quản lý, đổi trang bằng bàn phím và tải lại',async({page})=>{
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill('manager@club.example');
  await page.getByLabel('Mật khẩu').fill(process.env.DEMO_PASSWORD!);
  await page.getByRole('button',{name:'Đăng nhập'}).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Hội viên',exact:true}).click();
  await page.reload();
  await expect(page.getByText('Mai Nguyễn',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Đăng xuất'}).click();
  await expect(page.getByLabel('Mật khẩu')).toBeVisible();
});
