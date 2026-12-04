import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowRight, CalendarDays, Clock3, Footprints, LayoutDashboard, LogOut, MapPin, QrCode, RefreshCw, Ticket, UsersRound, type LucideIcon } from 'lucide-react';
import { date, type Named, type Workspace } from './api';
import { Brand, State } from './ui';
import './member-portal.css';
import { scrollScene } from './scroll-scene';
import { useNavGlide } from './interactive-motion';

type Item = {path:string; name:string; icon:LucideIcon};
type PortalProps = {
  name:string; items:Item[]; branches:Named[]; branchId:string; chooseBranch:(id:string)=>void;
  refresh?:()=>void; busy:boolean; signOut:()=>void; children:ReactNode;
};
const tabLabels: Record<string,string> = {'/tong-quan':'Trang chủ','/hop-dong':'Gói tập','/qr':'QR vào cửa','/lop-nhom':'Lớp nhóm','/lich-tuan':'Lịch tuần'};
const tabs=['/tong-quan','/hop-dong','/qr','/lop-nhom','/lich-tuan'];

export function MemberPortal({name,items,branches,branchId,chooseBranch,refresh,busy,signOut,children}:PortalProps) {
  const nav = useNavGlide();
  const initials=name.trim().split(/\s+/).slice(-2).map(word=>word[0]).join('').toUpperCase();
  return <div className="member-portal">
    <a className="mp-skip" href="#member-content">Đến nội dung chính</a>
    <header className="mp-header"><div className="mp-frame mp-banner">
      <NavLink className="mp-brand" to="/tong-quan" aria-label="Nhịp Club, trang chủ"><Brand/></NavLink>
      <div className="mp-account"><span className="mp-avatar" aria-hidden="true">{initials}</span><span className="mp-name"><b>{name}</b><span>Hội viên</span></span>
      <button type="button" className="mp-signout" aria-label="Đăng xuất" onClick={signOut}><LogOut size={17}/><span>Đăng xuất</span></button></div>
    </div></header>
    <nav ref={nav} className="mp-nav mp-frame club-glide" aria-label="Điều hướng hội viên">
      {items.map(({path,name:label,icon:Icon})=><NavLink className={!tabs.includes(path)?'mp-extra':undefined} end key={path} to={path} aria-label={label}><span className="club-nav-ink" aria-hidden="true"/><Icon size={19} aria-hidden="true"/><span className="mp-desktop-label">{label}</span><span aria-hidden="true" className="mp-mobile-label">{tabLabels[path] || label}</span></NavLink>)}
    </nav>
    <main id="member-content" tabIndex={-1} className="mp-frame mp-main">
      <div className="mp-tools">
        <label className="mp-branch"><MapPin size={17} aria-hidden="true"/> <span>Chi nhánh</span><select value={branchId} onChange={e=>chooseBranch(e.target.value)} disabled={!branches.length}>
          {!branches.some(b=>b.id===branchId) && <option value={branchId}>{branches.length?'Chọn chi nhánh':'Đang tải…'}</option>}
          {branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
        </select></label>
        {refresh && <button type="button" className="mp-refresh" disabled={busy} onClick={refresh}><RefreshCw size={15}/><span>{busy?'Đang cập nhật':'Cập nhật'}</span></button>}
      </div>
      {children}
      <nav className="mp-more" aria-label="Tiện ích hội viên">
        {items.filter(i=>!tabs.includes(i.path)).map(({path,name:label,icon:Icon})=><NavLink end key={path} to={path}><Icon size={15} aria-hidden="true"/>{label}</NavLink>)}
      </nav>
    </main>
    <footer className="mp-frame mp-footer"><Footprints size={17} aria-hidden="true"/> Nhịp Club <span>·</span> Tập theo nhịp của bạn</footer>
  </div>;
}

export function MemberHome({data,name,branchName}:{data?:Workspace; name:string; branchName?:string}) {
  const now=Date.now();
  const active=(data?.contracts || []).filter(c=>c.status==='ACTIVE' && c.startsAt && Date.parse(c.startsAt)<=now && c.endsAt && Date.parse(c.endsAt)>now);
  const upcoming=[
    ...(data?.bookings || []).filter(b=>b.status==='BOOKED').map(b=>({startsAt:b.startsAt,title:'PT · '+b.trainer.name,path:'/lich-pt'})),
    ...(data?.classes || []).filter(c=>c.bookings.length).map(c=>({startsAt:c.startsAt,title:c.name,path:'/lich-tuan'}))
  ].filter(s=>Date.parse(s.startsAt)>now).sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt))[0];
  const nextClass=(data?.classes || []).filter(c=>!c.bookings.length && Date.parse(c.startsAt)>now).sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt))[0];
  const hasPt=active.some(c=>c.kind==='PT' && c.available>0);
  const needsConfirmation=data?.bookings.some(b=>b.status==='AWAITING_MEMBER_CONFIRMATION');
  const latest=data?.recentVisits.slice().sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt))[0];
  return <div className="mp-home">
    <section ref={scrollScene} data-light className="mp-hero" aria-label="Chào mừng hội viên">
      <div className="mp-ring" aria-hidden="true"><i/><i/><i/><span><Footprints size={52} strokeWidth={1.45}/></span></div>
      <div className="mp-welcome">
        <p className="mp-kicker"><LayoutDashboard size={15} aria-hidden="true"/> {branchName || 'Không gian hội viên'}</p>
        <h2>Chào {name.trim() || 'bạn'}!</h2>
        <div className="mp-shortcuts">
          <NavLink className="mp-cta" to="/qr"><QrCode size={20} aria-hidden="true"/>Mã QR</NavLink>
          <NavLink to={hasPt?'/lich-pt':'/lich-tuan'}><CalendarDays size={18} aria-hidden="true"/>Đặt lịch</NavLink>
          <NavLink to="/hop-dong"><Ticket size={18} aria-hidden="true"/>Gói của tôi</NavLink>
        </div>
      </div>
    </section>
    {data && <div className="mp-grid">
      <section ref={scrollScene} data-light className="mp-card"><div className="mp-card-top"><span className="mp-icon"><Ticket size={22} aria-hidden="true"/></span>{active.length>0 && <State value="ACTIVE"/>}</div>
        <h2>Gói tập của bạn</h2>
        {active.map(c=><div key={c.id}><strong>{c.planName}</strong>
          {c.kind==='PT' && <p>Còn {c.remaining}/{c.total} buổi PT · Đang giữ {c.held}</p>}
          {c.doorAccess && <p>Được vào cửa bằng mã QR.</p>}
          <p>Hạn đến {date(c.endsAt!)}</p></div>)}
        {!active.length && <p>Chưa có gói đang dùng tại cơ sở này. Ghé quầy để đăng ký hoặc gia hạn.</p>}
        <NavLink to="/hop-dong" className="mp-link">Xem chi tiết gói <ArrowRight size={16} aria-hidden="true"/></NavLink>
      </section>
      <section ref={scrollScene} data-light className="mp-card"><div className="mp-card-top"><span className="mp-icon mp-violet"><CalendarDays size={22} aria-hidden="true"/></span></div>
        <h2>Lịch sắp tới</h2>
        {upcoming ? <><strong>{upcoming.title}</strong><p>{date(upcoming.startsAt)}</p></> : <p>Bạn chưa đặt buổi tập sắp tới. Mở lịch tuần để chọn giờ.</p>}
        {needsConfirmation && <NavLink to="/lich-pt" className="mp-link">Xác nhận buổi PT đã tập</NavLink>}
        <NavLink to={upcoming?.path || '/lich-tuan'} className="mp-link">Xem lịch tập <ArrowRight size={16} aria-hidden="true"/></NavLink>
      </section>
      <section ref={scrollScene} data-light className="mp-card"><div className="mp-card-top"><span className="mp-icon mp-peach"><UsersRound size={22} aria-hidden="true"/></span></div>
        <h2>Khám phá lớp nhóm</h2>
        {nextClass ? <><strong>{nextClass.name}</strong><p>{date(nextClass.startsAt)} · {nextClass.room.name}</p></> : <p>Chưa có lớp mới để khám phá tại chi nhánh này.</p>}
        <NavLink to="/lop-nhom" className="mp-link">Khám phá lớp <ArrowRight size={16} aria-hidden="true"/></NavLink>
      </section>
    </div>}
    {(latest || hasPt) && <section className="mp-activity" aria-label="Thông tin tập luyện">
      {latest && <p><Clock3 size={17} aria-hidden="true"/> Lượt vào gần nhất <strong>{date(latest.createdAt)}</strong></p>}
      {hasPt && <NavLink className="mp-link" to="/lich-pt">Quản lý lịch PT <ArrowRight size={16} aria-hidden="true"/></NavLink>}
    </section>}
  </div>;
}
