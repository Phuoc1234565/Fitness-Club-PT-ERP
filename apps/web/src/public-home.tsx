import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, Clock3, Dumbbell, MapPin, ScanLine, Ticket, UsersRound } from 'lucide-react';
import { currency, type Named } from './api';
import { Brand } from './ui';
import './public-home.css';
import { scrollScene } from './scroll-scene';
import { ActivityTrail } from './interactive-motion';

type PublicPlan={id:string;name:string;kind:'DAY'|'TERM'|'PT';price:number;months:number;sessions:number;chain:boolean;doorAccess:boolean;groupAccess:boolean};
type Catalog={branches:(Named & {plans:PublicPlan[]})[]};
async function catalog():Promise<Catalog>{
  const response=await fetch('/api/v1/public/catalog');
  if(!response.ok)throw new Error('Chưa tải được bảng giá.');
  return response.json() as Promise<Catalog>;
}
const categories=[
  {id:'gym',eyebrow:'01 / TỰ TẬP',name:'Gym tự tập',copy:'Tự chọn bài và lịch tập. Không cần mua PT hay đặt lớp.',icon:Dumbbell},
  {id:'pt',eyebrow:'02 / HUẤN LUYỆN',name:'PT 1 kèm 1',copy:'Hẹn giờ với huấn luyện viên để được hướng dẫn kỹ thuật và lên lộ trình theo mục tiêu.',icon:UsersRound},
  {id:'groups',eyebrow:'03 / LỚP NHÓM',name:'Yoga & lớp nhóm',copy:'Tập cùng nhóm có hướng dẫn. Hội viên có quyền lớp nhóm có thể xem lịch và giữ chỗ.',icon:CalendarDays}
];
function PlanCard({plan,onSelect}:{plan:PublicPlan;onSelect:(plan:PublicPlan)=>void}){
  return <article data-light className={'nc-plan '+(plan.kind==='PT'?'nc-pt':'')}>
    <span className="nc-plan-type"><Ticket size={15} aria-hidden="true"/> {plan.kind==='DAY'?'Tập thử':plan.kind==='PT'?'Huấn luyện 1 kèm 1':'Gói thời hạn'}</span>
    <h3>{plan.name}</h3><p className="nc-price">{currency(plan.price)} <span>/ {plan.kind==='DAY'?'24 giờ':plan.kind==='PT'?plan.sessions+' buổi':plan.months+' tháng'}</span></p>
    <p>{plan.kind==='DAY'?'Hiệu lực 24 giờ từ lúc thu tiền. Tự tập tại chi nhánh bán vé.':<>
      {plan.kind==='PT' && <>Đặt lịch riêng trong {plan.months} tháng. </>}
      {plan.chain?'Tập tại các cơ sở trong hệ thống.':'Tập tại chi nhánh đăng ký.'}
      {plan.groupAccess && ' Có quyền đặt lớp nhóm.'}</>}</p>
    <a href="#chi-nhanh" onClick={()=>onSelect(plan)}>Đăng ký tại quầy <ArrowUpRight size={16} aria-hidden="true"/></a>
  </article>;
}
export default function PublicHome(){
  const q=useQuery({queryKey:['public','catalog'],queryFn:catalog,staleTime:60_000});
  const [branchId,setBranch]=useState(''),[selected,setSelected]=useState<PublicPlan>();
  const branches=q.data?.branches ?? [];
  const branch=branches.find(b=>b.id===branchId) || branches[0];
  const gym=(branch?.plans ?? []).filter(p=>p.kind!=='PT' && p.doorAccess).sort((a,b)=>Number(b.kind==='DAY')-Number(a.kind==='DAY') || a.price-b.price);
  const pt=branch?.plans.filter(p=>p.kind==='PT') ?? [];
  return <div className="nc-public">
    <a href="#gioi-thieu" className="nc-skip">Đến nội dung chính</a>
    <header className="nc-top"><div className="nc-wrap nc-top-inner"><a href="/" className="nc-brand" aria-label="Trang chủ Nhịp Club"><Brand/></a>
      <nav aria-label="Điều hướng trang chủ"><a href="#goi-tap">Gói tập</a><a href="#huan-luyen">PT & lớp nhóm</a><a href="#chi-nhanh">Chi nhánh</a></nav>
      <Link className="nc-login" to="/dang-nhap" aria-label="Đăng nhập hội viên">Đăng nhập <span>hội viên</span> <ArrowUpRight size={16} aria-hidden="true"/></Link></div></header>
    <main id="gioi-thieu">
      <section className="nc-hero" ref={scrollScene} data-light><ActivityTrail/><div className="nc-wrap nc-hero-inner">
        <div className="nc-hero-copy"><p className="nc-kicker"><span/> NHỊP CLUB / GYM & HUẤN LUYỆN</p>
        <h1><span className="nc-line"><span>Tập theo nhịp</span></span>{' '}<span className="nc-line"><em>của bạn.</em></span></h1>
        <p>Thử một ngày, tập đều mỗi tháng, hoặc đi cùng PT. Bạn chọn cách tập, Nhịp Club giúp bạn bắt đầu.</p>
        <div className="nc-hero-links"><Link className="nc-button" to="/demo">Xem demo <ArrowRight size={18} aria-hidden="true"/></Link>
        <a href="#goi-tap">Xem gói tập <ArrowDown size={16} aria-hidden="true"/></a></div></div>
        <figure className="nc-hero-art"><img src="/gym-floor.svg" width="900" height="580" alt="Minh họa phòng gym với giàn squat, bánh tạ và ghế tập"/><figcaption><span>01</span> Không gian tập minh họa</figcaption></figure>
      </div></section>
      <div className="nc-services nc-wrap" ref={scrollScene}>{categories.map(({id,eyebrow,name,copy,icon:Icon})=><article key={id}><Icon size={25} aria-hidden="true"/><div><p className="nc-overline">{eyebrow}</p><h2>{name}</h2><p>{copy}</p></div></article>)}</div>
      <section ref={scrollScene} id="goi-tap" className="nc-wrap nc-section">
        <div className="nc-section-head"><div><p className="nc-overline">01 / BẢNG GIÁ GYM</p><h2>Chọn gói tự tập</h2><p>Không cần mua kèm PT. Giá dưới đây tính theo chi nhánh.</p></div>
        {!!branches.length && <label>Chi nhánh<select value={branch?.id || ''} onChange={e=>{setSelected(undefined);setBranch(e.target.value)}}>{branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}</div>
        {q.isPending?<p role="status">Đang tải bảng giá…</p>:q.isError?<div className="nc-feedback" role="alert">Chưa tải được bảng giá. <button type="button" onClick={()=>void q.refetch()}>Thử lại</button></div>:gym.length?<div className="nc-grid">{gym.map(p=><PlanCard key={p.id} plan={p} onSelect={setSelected}/>)}</div>:<p>Chi nhánh chưa công bố gói tự tập.</p>}
      </section>
      <section ref={scrollScene} id="huan-luyen" className="nc-wrap nc-section nc-coaching"><div><p className="nc-overline">02 / TẬP CÓ HƯỚNG DẪN</p><h2>PT và lớp nhóm</h2><p>PT là dịch vụ 1 kèm 1. Yoga là lớp nhóm. Cả hai đều không bắt buộc nếu bạn chỉ muốn vào gym tự tập.</p></div>
        <div className="nc-grid">{pt.map(p=><PlanCard key={p.id} plan={p} onSelect={setSelected}/>)}<article className="nc-plan nc-group"><span className="nc-plan-type"><CalendarDays size={15} aria-hidden="true"/> Lớp nhóm</span><h3>Yoga</h3><p>Lịch và số chỗ hiển thị trong cổng hội viên. Nếu lớp đầy, bạn có thể tham gia hàng chờ.</p><Link to="/lich-tuan">Xem lịch hội viên <ArrowRight size={16} aria-hidden="true"/></Link></article></div>
      </section>
      <section ref={scrollScene} id="chi-nhanh" className="nc-wrap nc-section"><div className="nc-visit">
        <div><p className="nc-overline">03 / ĐẾN TẬP</p><h2>{branch?.name || 'Ghé quầy Nhịp Club'}</h2><p>{selected?<>Bạn chọn <strong>{selected.name}</strong> · {currency(selected.price)}.</>:'Chọn gói phù hợp rồi báo tên gói cho lễ tân khi tới phòng.'}</p>
        <p>Đăng ký và thanh toán tại quầy. Trang này không thu tiền online.</p></div>
        <div className="nc-visit-details"><p><MapPin size={20} aria-hidden="true"/> <span>Cơ sở: <b>{branch?.name || 'chưa có thông tin'}</b></span></p><p><Clock3 size={20} aria-hidden="true"/> <span>Giờ mở cửa: hỏi lễ tân</span></p><Link to="/dang-nhap"><ScanLine size={20} aria-hidden="true"/> Vào cổng hội viên</Link></div>
      </div></section>
    </main>
    <footer className="nc-footer"><div className="nc-wrap"><Brand/><p>Fitness Club & PT ERP · Dự án demo</p><Link to="/dang-nhap">Đăng nhập nhân viên / hội viên <ArrowUpRight size={15} aria-hidden="true"/></Link></div></footer>
  </div>;
}
