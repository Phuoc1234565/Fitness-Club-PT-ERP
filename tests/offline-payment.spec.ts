import { expect,test } from '@playwright/test';

test('Quầy tra cứu, thử lại và nhận kết quả thanh toán giả lập',async({page})=>{
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill('sales@club.example');
  await page.getByLabel('Mật khẩu').fill(process.env.DEMO_PASSWORD!);
  await page.getByRole('button',{name:'Đăng nhập'}).click();
  await page.getByRole('link',{name:'Hợp đồng',exact:true}).click();
  await page.getByRole('combobox',{name:'Hội viên',exact:true}).selectOption({index:1});
  await page.getByRole('combobox',{name:'Gói tập',exact:true}).selectOption({index:1});
  await page.getByRole('button',{name:'Lập hợp đồng'}).click();
  const create=()=>page.getByRole('button',{name:'Tạo yêu cầu thanh toán giả lập'}).click();
  await create();
  await page.getByRole('link',{name:'Xem trạng thái yêu cầu'}).click();
  await page.goto(page.url()+'?state=PAID');
  await expect(page.getByRole('heading',{name:'Chờ thanh toán'})).toBeVisible();
  for (const [button,label] of [['Mô phỏng thất bại','Thất bại'],['Mô phỏng hết hạn','Hết hạn'],['Mô phỏng thành công','Đã thanh toán']]) {
    await page.getByRole('link',{name:'Về hợp đồng'}).click();
    await create();
    await page.getByRole('button',{name:button}).click();
    await expect(page.getByRole('heading',{name:label,exact:true})).toBeVisible();
  }
  await page.reload();
  await expect(page.getByRole('heading',{name:'Đã thanh toán'})).toBeVisible();
  await page.getByRole('link',{name:'Về hợp đồng'}).click();
  await expect(page.getByText('Đang hoạt động',{exact:true})).toBeVisible();
});
