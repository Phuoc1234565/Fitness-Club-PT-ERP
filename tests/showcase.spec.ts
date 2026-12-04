import {expect,test,type Page} from '@playwright/test';
import {scanDisplayedQr} from './qr-camera';
import {call} from './helpers';
import {observeSession} from './session-timeline';

for(const width of [360,390,1280]){
  test('Khách xem toàn bộ kịch bản bằng bàn phím, '+width+' px',async({page})=>{
    await page.setViewportSize({width,height:820});
    await page.goto('/');
    // Wait for the homepage catalog request before observing the standalone tour.
    await expect(page.getByRole('heading',{name:'Gym tự tập · 1 tháng'})).toBeVisible();
    const apiRequests:string[]=[];
    page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))apiRequests.push(r.method())});
    await page.getByRole('link',{name:'Xem demo',exact:true}).click();
    const headings=['Xem gói tập','Kiểm tra QR','Ghi nhận đã dạy','Xác nhận đã tập','Đối chiếu tiền công'];
    for(const [i,title] of headings.entries()){
      await expect(page.getByRole('heading',{name:title})).toBeVisible();
      await expect(page.getByText('Dữ liệu mẫu · Không ghi vào hệ thống')).toBeInViewport();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      if(i===2){await page.reload();await expect(page.getByRole('heading',{name:title})).toBeVisible()}
      if(i<headings.length-1){
        const next=page.getByRole('link',{name:'Bước tiếp theo'});
        await next.focus();await page.keyboard.press('Enter');
      }
    }
    await expect(page.getByText('150.000 ₫',{exact:true})).toBeVisible();
    await page.getByRole('link',{name:'Xem lại từ đầu'}).click();
    await expect(page.getByRole('heading',{name:'Xem gói tập'})).toBeVisible();
    await page.goto('/demo/buoc/khong-co');
    await expect(page.getByRole('heading',{name:'Không tìm thấy bước này'})).toBeVisible();
    await page.getByRole('link',{name:'Về đầu kịch bản'}).click();
    expect(apiRequests).toEqual([]);
    expect((await page.context().cookies()).some(c=>c.name==='club_refresh')).toBe(false);
    const bad=await page.request.get('/api/v1/unknown',{headers:{Accept:'text/html'}});
    expect(bad.status()).toBe(404);expect(bad.headers()['content-type']).toContain('application/json');
    expect((await (await page.request.get('/api/v1/public/catalog/ready')).json()).ready).toBe(true);
    expect((await page.request.get('/api/v1/me')).status()).toBe(401);
  });
}

async function loginInvite(page:Page,alias:string){
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(alias+'@invite.example');
  await page.getByLabel('Mật khẩu').fill(process.env['INVITE_'+alias.toUpperCase()+'_PASSWORD']!);
  await page.getByRole('button',{name:'Đăng nhập'}).click();
  await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
}

test('Lời mời trên bản build cùng origin dùng QR và xác nhận PT sau giờ kết thúc',async({browser})=>{
  const [member,desk,coach,manager]=await Promise.all([390,1280,1280,1280].map(width=>
    browser.newPage({baseURL:process.env.WEB_ORIGIN,viewport:{width,height:840}})));
  try{
    observeSession(member);
    await Promise.all([loginInvite(member,'member'),loginInvite(desk,'desk'),loginInvite(coach,'trainer'),loginInvite(manager,'manager')]);
    const refresh=(await member.context().cookies()).find(c=>c.name==='club_refresh');
    expect(refresh?.secure).toBe(true);expect(refresh?.httpOnly).toBe(true);expect(refresh?.sameSite).toBe('Strict');
    expect(refresh?.path).toBe('/api/v1/auth');
    await member.goto('/hop-dong');await member.reload();
    await expect(member.getByText(/Còn 10\/10 buổi/)).toBeVisible();
    const connected=desk.waitForEvent('websocket',{predicate:s=>new URL(s.url()).pathname.startsWith('/api/socket.io')}).then(async socket=>{
      expect(new URL(socket.url()).protocol).toBe('wss:');
      await socket.waitForEvent('framereceived',{predicate:f=>String(f.payload).startsWith('40{')});
      return socket;
    });
    await desk.goto('/check-in');await expect(desk.getByRole('button',{name:'Mở camera'})).toBeVisible();
    const counter=await connected;
    await member.goto('/qr');
    await expect(member.getByRole('img',{name:'Mã QR vào cửa'})).toBeVisible();
    await expect(member.getByLabel('Token thử tại quầy')).toHaveCount(0);
    await Promise.all([
      counter.waitForEvent('framereceived',{predicate:f=>String(f.payload).includes('"visits-changed"')}),
      scanDisplayedQr(member,desk)
    ]);
    await expect(desk.getByText('Đã vào cửa · Vy Lâm')).toBeVisible();
    await member.goto('/hop-dong');await expect(member.getByText(/Còn 10\/10 buổi/)).toBeVisible();
    await coach.goto('/lich-pt');await expect(coach.getByRole('button',{name:'Mô phỏng đã dạy'})).toHaveCount(0);
    await coach.getByRole('button',{name:'Đánh dấu đã dạy'}).click();
    await expect(coach.getByText('Đã gửi hội viên xác nhận.')).toBeVisible();
    await member.goto('/lich-pt');
    const confirmed=member.waitForResponse(r=>r.url().endsWith('/member-confirm'));
    await member.getByRole('button',{name:'Xác nhận đã tập'}).click();
    const response=await confirmed;expect(response.status()).toBe(201);
    const token=(await call('auth/login','',{email:'member@invite.example',password:process.env.INVITE_MEMBER_PASSWORD})).data.accessToken;
    expect((await call('pt/bookings/'+(await response.json()).id+'/member-confirm',token,{})).status).toBe(201);
    await member.goto('/hop-dong');await expect(member.getByText(/Còn 9\/10 buổi/)).toBeVisible();
    await manager.goto('/tien-cong');await expect(manager.locator('.row').filter({hasText:'150.000'})).toHaveCount(1);
    await member.getByRole('button',{name:'Đăng xuất'}).click();await member.goto('/hop-dong');
    await expect(member.getByLabel('Email')).toBeVisible();
  }finally{await Promise.all([member,desk,coach,manager].map(p=>p.close()))}
});
