import {test,expect,type Page} from '@playwright/test';
import {call,signIn} from './helpers';

async function openWeek(page:Page,alias:string,next:boolean) {
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(alias+'@club.example');
  await page.getByLabel('Mật khẩu').fill(process.env.DEMO_PASSWORD!);
  await page.getByRole('button',{name:'Đăng nhập'}).click();
  if(alias==='member'){
    await expect(page.getByText('Còn 10/10 buổi PT · Đang giữ 0')).toBeVisible();
    await expect(page.locator('section').filter({has:page.getByRole('heading',{name:'Lịch sắp tới'})})).toContainText('Yoga nền tảng');
  }
  await page.getByRole('link',{name:'Lịch tuần'}).click();
  if(next)await page.getByRole('button',{name:'Tuần sau'}).click();
  await page.getByRole('button',{name:/^Yoga nền tảng/}).click();
}
async function perform(page:Page,label:string) {
  await page.getByRole('combobox',{name:'Thao tác'}).selectOption({label});
  await page.getByRole('button',{name:label,exact:true}).click();
  await expect(page.getByRole('status').filter({hasText:'Đã cập nhật lịch.'})).toBeVisible();
}

test('Hai hội viên xử lý hàng chờ từ lịch tuần trên điện thoại và desktop',async({browser})=>{
  const sales=await signIn('sales');
  const branchId=(await call('branches',sales)).data[0].id;
  const info=(await call('workspace?branchId='+branchId,sales)).data;
  const session=info.classes.find((c:{name:string})=>c.name==='Yoga nền tảng');
  expect(session._count.bookings).toBe(session.capacity);
  const monday=(d:Date)=>{const local=new Date(+d+7*3600000);local.setUTCDate(local.getUTCDate()-(local.getUTCDay()+6)%7);return local.toISOString().slice(0,10)};
  const next=monday(new Date())!==monday(new Date(session.startsAt));
  const first=await browser.newPage({baseURL:process.env.WEB_ORIGIN,viewport:{width:1200,height:850}});
  const second=await browser.newPage({baseURL:process.env.WEB_ORIGIN,viewport:{width:390,height:844}});
  try{
    await Promise.all([openWeek(first,'member',next),openWeek(second,'member2',next)]);
    await perform(second,'Vào hàng chờ');
    await expect(second.getByText('Đang chờ · vị trí 1',{exact:true})).toBeVisible();
    await perform(first,'Hủy chỗ');
    await second.reload();
    if(next)await second.getByRole('button',{name:'Tuần sau'}).click();
    await second.getByRole('button',{name:/^Yoga nền tảng/}).click();
    await perform(second,'Nhận suất');
    await expect(second.getByText('Đã đặt',{exact:true})).toBeVisible();
    await second.getByRole('button',{name:'Tuần trước'}).click();
    await second.getByRole('button',{name:'Hôm nay'}).click();
    expect(await second.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }finally{await Promise.all([first.close(),second.close()])}
});
