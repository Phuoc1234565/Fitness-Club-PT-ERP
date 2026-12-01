import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowRight, CalendarDays, Clock3, Footprints, LayoutDashboard, LogOut, MapPin, QrCode, RefreshCw, Ticket, UsersRound, type LucideIcon } from 'lucide-react';
import { date, type Named, type Workspace } from './api';
import { Brand, State } from './ui';
import './member-portal.css';

type Item = {path:string; name:string; icon:LucideIcon};
type PortalProps = {
  name:string; items:Item[]; branches:Named[]; branchId:string; chooseBranch:(id:string)=>void;
  refresh?:()=>void; busy:boolean; signOut:()=>void; children:ReactNode;
};
const tabLabels: Record<string,string> = {'/tong-quan':'Trang chủ','/hop-dong':'Gói tập','/qr':'QR vào cửa','/lop-nhom':'Lớp nhóm','/lich-tuan':'Lịch tuần'};
const tabs=['/tong-quan','/hop-dong','/qr','/lop-nhom','/lich-tuan'];

export function MemberPortal({name,items,branches,branchId,chooseBranch,refresh,busy,signOut,children}:PortalProps) {
  const initials=name.trim().split(/\s+/).slice(-2).map(word=>word[0]).join('').toUpperCase();
  return <div className="member-portal">
    <a className="mp-skip" href="#member-content">Đến nội dung chính</a>
    <header className="mp-header"><div className="mp-frame mp-banner">
      <NavLink className="mp-brand" to="/tong-quan" aria-label="Nhịp Club, trang chủ"><Brand/></NavLink>
      <div className="mp-account"><span className="mp-avatar" aria-hidden="true">{initials}</span><span className="mp-name"><b>{name}</b><span>Hội viên</span></span>
      <button type="button" className="mp-signout" aria-label="Đăng xuất" onClick={signOut}><LogOut size={17}/><span>Đăng xuất</span></button></div>
    </div></header>
    <nav className="mp-nav mp-frame" aria-label="Điều hướng hội viên">
      {items.map(({path,name:label,icon:Icon})=><NavLink className={!tabs.includes(path)?'mp-extra':undefined} end key={path} to={path} aria-label={label}><Icon size={19} aria-hidden="true"/><span className="mp-desktop-label">{label}</span><span aria-hidden="true" className="mp-mobile-label">{tabLabels[path] || label}</span></NavLink>)}
    </nav>
    <main id="member-content" tabIndex={-1} className="mp-frame mp-main">
      <div className="mp-tools">
        <label className="mp-branch"><MapPin size={17} aria-hidden="true"/> <span>Chi nhánh</span><select value={branchId} onChange={e=>chooseBranch(e.target.value)} disabled={!branches.length}>
          {!branches.some(b=>b.id===branchId) && <option value={branchId}>{branches.length?'Chọn chi nhánh':'Đang tải…'}</option>}
          {branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
        </select></label>
        {refresh && <button type="button" className="mp-refresh" disabled={busy} onClick={refresh}><RefreshCw size={15}/><span>{busy?'Đang cập nhật':'Cập nhật'}</span></button>}
      </div>
      <nav className="mp-more" aria-label="Tiện ích hội viên">
        {items.filter(i=>!tabs.includes(i.path)).map(({path,name:label,icon:Icon})=><NavLink end key={path} to={path}><Icon size={15} aria-hidden="true"/>{label}</NavLink>)}
      </nav>
      {children}
    </main>
    <footer className="mp-frame mp-footer"><Footprints size={17} aria-hidden="true"/> Nhịp Club <span>·</span> Tập theo nhịp của bạn</footer>
  </div>;
}

export function MemberHome({data,name,branchName}:{data?:Workspace; name:string; branchName?:string}) {
  const now=Date.now();
  const contracts=(data?.contracts || []).filter(c=>c.kind==='TERM' || c.kind==='DAY');
  const active=contracts.filter(c=>c.status==='ACTIVE' && (!c.endsAt || Date.parse(c.endsAt)>=now))
    .sort((a,b)=>(b.endsAt ? Date.parse(b.endsAt):0)-(a.endsAt ? Date.parse(a.endsAt):0))[0];
  const booked=(data?.bookings || []).filter(b=>b.status==='BOOKED' && Date.parse(b.startsAt)>now).sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt));
  const nextClass=(data?.classes || []).filter(c=>Date.parse(c.startsAt)>now).sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt))[0];
  const hasPt=data?.contracts.some(c=>c.kind==='PT' && c.status==='ACTIVE' && c.remaining>0 && (!c.endsAt || Date.parse(c.endsAt)>=now));
  const needsConfirmation=data?.bookings.some(b=>b.status==='AWAITING_MEMBER_CONFIRMATION');
  const latest=data?.recentVisits.slice().sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt))[0];
  return <div className="mp-home">
    <section className="mp-hero" aria-label="Chào mừng hội viên">
      <div className="mp-ring" aria-hidden="true"><i/><i/><i/><span><Footprints size={52} strokeWidth={1.45}/></span></div>
      <div className="mp-welcome">
        <p className="mp-kicker"><LayoutDashboard size={15} aria-hidden="true"/> {branchName || 'Không gian hội viên'}</p>
        <h2>Chào {name.trim() || 'bạn'}!</h2>
        <p>Sẵn sàng cho buổi tập tiếp theo?</p>
        <NavLink className="mp-cta" to="/qr"><QrCode size={21} aria-hidden="true"/> Mở QR vào cửa <ArrowRight size={17} aria-hidden="true"/></NavLink>
      </div>
    </section>
    {data && <div className="mp-grid">
      <section className="mp-card"><div className="mp-card-top"><span className="mp-icon"><Ticket size={22} aria-hidden="true"/></span>{active && <State value={active.status}/>}</div>
        <h2>Gói tập của bạn</h2>
        {active ? <><strong>{active.planName}</strong><p>{active.endsAt ? 'Hạn đến '+date(active.endsAt):'Đang hoạt động'}</p></> : <p>{contracts.length?'Kiểm tra trạng thái và hạn của gói trong Gói của tôi.':'Bạn chưa có gói tập tại chi nhánh này.'}</p>}
        <NavLink to="/hop-dong" className="mp-link">Xem chi tiết gói <ArrowRight size={16} aria-hidden="true"/></NavLink>
      </section>
      <section className="mp-card"><div className="mp-card-top"><span className="mp-icon mp-violet"><CalendarDays size={22} aria-hidden="true"/></span></div>
        <h2>Lịch sắp tới</h2>
        {needsConfirmation ? <><strong>Buổi PT chờ xác nhận</strong><p>Mở lịch PT để kiểm tra và xác nhận buổi đã tập.</p></> : booked[0] ? <><strong>Tập cùng {booked[0].trainer.name}</strong><p>{date(booked[0].startsAt)}</p></> : <p>Xem lịch tuần để chọn buổi tập phù hợp với bạn.</p>}
        <NavLink to={needsConfirmation || booked.length?'/lich-pt':'/lich-tuan'} className="mp-link">Xem lịch tập <ArrowRight size={16} aria-hidden="true"/></NavLink>
      </section>
      <section className="mp-card"><div className="mp-card-top"><span className="mp-icon mp-peach"><UsersRound size={22} aria-hidden="true"/></span></div>
        <h2>Khám phá lớp nhóm</h2>
        {nextClass ? <><strong>{nextClass.name}</strong><p>{date(nextClass.startsAt)} · {nextClass.room.name}</p></> : <p>Chưa có lớp nhóm sắp tới tại chi nhánh này.</p>}
        <NavLink to="/lop-nhom" className="mp-link">Khám phá lớp <ArrowRight size={16} aria-hidden="true"/></NavLink>
      </section>
    </div>}
    {(latest || hasPt) && <section className="mp-activity" aria-label="Thông tin tập luyện">
      {latest && <p><Clock3 size={17} aria-hidden="true"/> Lượt vào gần nhất <strong>{date(latest.createdAt)}</strong></p>}
      {hasPt && <NavLink className="mp-link" to="/lich-pt">Quản lý lịch PT <ArrowRight size={16} aria-hidden="true"/></NavLink>}
    </section>}
  </div>;
}
