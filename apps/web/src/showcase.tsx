import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarCheck, CircleCheck, ClipboardCheck, QrCode, Ticket, Wallet } from 'lucide-react';
import { Brand } from './ui';
import './showcase.css';

// This public walkthrough has its own fictional records and never opens a session.
const steps=[
  {slug:'goi-tap',role:'Hội viên',title:'Xem gói tập',icon:Ticket,subject:'Gói PT cá nhân',value:'10/10 buổi',
    rows:[['Hội viên','An Lê'],['Quyền vào cửa','Gym và lớp nhóm'],['Lịch đã đặt','PT cùng Hà · 08:00–09:00']],
    note:'An có thể vào phòng gym bằng QR. Mỗi buổi PT được ghi nhận riêng theo lịch hẹn.'},
  {slug:'vao-cua',role:'Quầy',title:'Kiểm tra QR',icon:QrCode,subject:'Lượt vào cửa',value:'07:52',
    rows:[['Hội viên','An Lê'],['Chi nhánh','Nhịp Club · Cơ sở mẫu'],['Số dư PT','10/10 buổi']],
    note:'Quầy kiểm tra quyền vào cửa. Lượt vào giữ nguyên số buổi PT. Biểu tượng QR ở đây chỉ để minh họa.'},
  {slug:'da-day',role:'Huấn luyện viên',title:'Ghi nhận đã dạy',icon:CalendarCheck,subject:'Buổi PT của An',value:'Chờ hội viên',
    rows:[['Huấn luyện viên','Hà Trần'],['Buổi tập','08:00–09:00 · Đã kết thúc'],['Số dư PT','10/10 buổi']],
    note:'Sau giờ kết thúc, Hà đánh dấu đã dạy. Buổi tập chờ An xác nhận trước khi ghi công.'},
  {slug:'xac-nhan',role:'Hội viên',title:'Xác nhận đã tập',icon:CircleCheck,subject:'Gói PT cá nhân',value:'9/10 buổi',
    rows:[['Hội viên','An Lê'],['Buổi PT','Đã hoàn tất'],['Biến động','Trừ 1 buổi']],
    note:'An xác nhận buổi vừa tập. Trong nghiệp vụ, sổ buổi và tiền công được ghi cùng một giao dịch.'},
  {slug:'tien-cong',role:'Quản lý',title:'Đối chiếu tiền công',icon:Wallet,subject:'Tiền công của Hà',value:'150.000 ₫',
    rows:[['Chi nhánh','Nhịp Club · Cơ sở mẫu'],['Số bút toán','1 khoản công PT'],['Căn cứ','Buổi tập đã được hai phía xác nhận']],
    note:'Quản lý đối chiếu khoản công theo buổi. Gửi lại xác nhận vẫn chỉ có một bút toán.'}
] as const;
const path=(slug:string)=>'/demo/'+slug;

export default function Showcase(){
  const step=useParams()['*'];
  const index=step?steps.findIndex(item=>item.slug===step):0;
  const current=steps[index];
  return <div className="showcase">
    <a className="sc-skip" href="#sc-content">Đến nội dung chính</a>
    <header className="sc-header"><div><Link to="/" aria-label="Trang chủ Nhịp Club"><Brand/></Link>
      <Link to="/dang-nhap">Đăng nhập riêng <ArrowRight size={16}/></Link></div>
      <p><ClipboardCheck size={16} aria-hidden="true"/> Dữ liệu mẫu · Không ghi vào hệ thống</p></header>
    <main id="sc-content" className="sc-main">
      <h1>Một buổi tập ở Nhịp Club</h1>
      {!current?<section><h2>Không tìm thấy bước này</h2><Link to="/demo">Về đầu kịch bản</Link></section>:<>
        <div className="sc-layout">
          <nav aria-label="Các bước trải nghiệm">{steps.map(({slug,role,title,icon:Icon},i)=>
            <Link key={slug} to={path(slug)} aria-current={index===i?'step':undefined}>
              <Icon size={20} aria-hidden="true"/><span><small>{role}</small>{title}</span></Link>)}</nav>
          <section className="sc-scene" aria-live="polite" aria-atomic="true">
            <div className="sc-ticket"><p>{current.role} · Bước {index+1}/{steps.length}</p><h2>{current.title}</h2>
              <div className="sc-balance"><current.icon size={38} aria-hidden="true"/><div><span>{current.subject}</span><strong>{current.value}</strong></div></div></div>
            <dl>{current.rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            <p className="sc-note">{current.note}</p>
          </section>
        </div>
        <div className="sc-controls">{index>0 && <Link to={path(steps[index-1].slug)}><ArrowLeft size={17}/>Bước trước</Link>}
          <Link className="sc-next" to={index+1<steps.length?path(steps[index+1].slug):'/demo'}>
            {index+1<steps.length?'Bước tiếp theo':'Xem lại từ đầu'}<ArrowRight size={17}/></Link></div>
      </>}
    </main>
  </div>;
}
