import {test,expect,type Page} from '@playwright/test';
import {call,signIn} from './helpers';

async function openRequests(page:Page,alias:string) {
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(alias+'@club.example');
  await page.getByLabel('Mật khẩu').fill(process.env.DEMO_PASSWORD!);
  await page.getByRole('button',{name:'Đăng nhập'}).click();
  await page.getByRole('link',{name:'Yêu cầu gói tập'}).click();
}

test('Hội viên gửi bảo lưu và chuyển nhượng, người nhận xác nhận, quản lý duyệt',async({browser})=>{
  const sales=await signIn('sales'), owner=await signIn('member');
  const {id:memberId,branchId}=(await call('me',owner)).data.profile;
  const {plans}=(await call('workspace?branchId='+branchId,owner)).data;
  const ids:string[]=[];
  for(const kind of ['TERM','PT']){
    const plan=plans.find((p:{kind:string})=>p.kind===kind);
    const sale=await call('contracts',sales,{memberId,branchId,planId:plan.id});
    expect(sale.status).toBe(201);
    expect((await call('contracts/'+sale.data.id+'/payments',sales,{})).status).toBe(201);
    ids.push(sale.data.id);
  }
  const [member,manager,recipient]=await Promise.all([1,2,3].map(()=>browser.newPage({baseURL:process.env.WEB_ORIGIN})));
  try{
    await openRequests(member,'member');
    await member.getByRole('combobox',{name:'Gói áp dụng'}).selectOption(ids[0]);
    const future=new Date(Date.now()+4*86400000).toISOString().slice(0,10);
    await member.getByLabel('Từ ngày').fill(future);
    await member.getByLabel('Đến hết ngày').fill(future);
    await member.getByLabel('Lý do yêu cầu').fill('Đi công tác');
    await member.getByRole('button',{name:'Gửi yêu cầu'}).click();
    await openRequests(manager,'manager');
    await manager.getByLabel('Lý do xử lý').fill('Đồng ý bảo lưu');
    await manager.getByRole('button',{name:'Duyệt',exact:true}).click();
    await expect(manager.getByRole('button',{name:'Duyệt',exact:true})).toHaveCount(0);
    await member.getByRole('combobox',{name:'Loại yêu cầu'}).selectOption('TRANSFER');
    await member.getByRole('combobox',{name:'Gói áp dụng'}).selectOption(ids[1]);
    await member.getByLabel('Email người nhận').fill('member2@club.example');
    await member.getByLabel('Lý do yêu cầu').fill('Chuyển gói cho Huy');
    await member.getByRole('button',{name:'Gửi yêu cầu'}).click();
    await openRequests(recipient,'member2');
    await recipient.getByRole('button',{name:'Xác nhận nhận gói'}).click();
    await expect(recipient.getByRole('button',{name:'Xác nhận nhận gói'})).toHaveCount(0);
    await manager.reload();
    await manager.getByLabel('Lý do xử lý').fill('Đã đối chiếu người nhận');
    await manager.getByRole('button',{name:'Duyệt',exact:true}).click();
    await expect(manager.getByRole('button',{name:'Duyệt',exact:true})).toHaveCount(0);
    await recipient.goto('/hop-dong');
    await expect(recipient.getByText(/Còn 10\/10 buổi/)).toBeVisible();
  }finally{await Promise.all([member.close(),manager.close(),recipient.close()])}
});
