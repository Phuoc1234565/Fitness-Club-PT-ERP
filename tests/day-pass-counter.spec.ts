import {expect,test,type Page} from '@playwright/test';
async function login(page:Page,email:string,password:string){
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button',{name:'Đăng nhập'}).click();
  await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
}
test('Lễ tân đăng ký khách mới và bán vé ngày; khách mở QR',async({browser})=>{
  const staff=await browser.newPage({baseURL:process.env.WEB_ORIGIN});
  const customer=await browser.newPage({baseURL:process.env.WEB_ORIGIN,viewport:{width:390,height:844}});
  const email='khach.test@club.example',password='GiaLapVeNgay123!';
  try{
    await login(staff,'sales@club.example',process.env.DEMO_PASSWORD!);
    await staff.getByRole('link',{name:'Hội viên',exact:true}).click();
    await staff.getByLabel('Họ và tên').fill('Khách thử vé ngày');
    await staff.getByLabel('Email đăng nhập').fill(email);
    await staff.getByLabel('Mật khẩu ban đầu').fill(password);
    await staff.getByRole('button',{name:'Tạo hội viên'}).click();
    await expect(staff.getByText('Khách thử vé ngày',{exact:true})).toBeVisible();
    await staff.getByRole('link',{name:'Hợp đồng',exact:true}).click();
    await staff.getByRole('combobox',{name:'Hội viên',exact:true}).selectOption({label:'Khách thử vé ngày'});
    const plan=staff.getByRole('combobox',{name:'Gói tập',exact:true});
    await plan.selectOption(await plan.locator('option').filter({hasText:'Vé gym 1 ngày'}).getAttribute('value') as string);
    await staff.getByRole('button',{name:'Lập hợp đồng'}).click();
    await staff.getByRole('button',{name:'Thu tiền mô phỏng'}).click();
    await expect(staff.getByText('Đang hoạt động',{exact:true})).toBeVisible();
    await login(customer,email,password);
    await expect(customer.getByText('Vé gym 1 ngày',{exact:true})).toBeVisible();
    await customer.getByRole('link',{name:'Mở QR vào cửa'}).click();
    await expect(customer.getByRole('img',{name:'Mã QR vào cửa'})).toBeVisible();
  }finally{await Promise.all([staff.close(),customer.close()])}
});
