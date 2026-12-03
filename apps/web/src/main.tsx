import { lazy,Suspense,useEffect,useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter,NavLink,Navigate,Route,Routes,useLocation } from 'react-router-dom';
import { OfflinePayment } from './offline-payment';
import { QueryClient,QueryClientProvider,useQuery,useQueryClient } from '@tanstack/react-query';
import { Building2, CalendarDays, CircleUserRound, ClipboardList, LayoutDashboard, LogOut, MapPin, QrCode, ScanLine, UsersRound, Wallet, RefreshCw, Layers, Activity, BarChart3, Bell } from 'lucide-react';
import { api, currency, date, labels, logout, restore, type Actor,type Named,type Workspace } from './api';
import { Brand, Button, Empty, Panel, State } from './ui';
import { AddMember,Contracts,Training,Classes } from './operations';
import './styles.css';
import './motion.css';
import { scrollScene } from './scroll-scene';
import { PointerLight, useNavGlide } from './interactive-motion';
import { MemberHome,MemberPortal } from './member-portal';
const PublicHome=lazy(()=>import('./public-home'));
const Showcase=lazy(()=>import('./showcase'));
const SignIn=lazy(()=>import('./access').then(m=>({default:m.SignIn})));
const BranchReport=lazy(()=>import('./branch-report'));
const Finance=lazy(()=>import('./finance'));
const Inbox=lazy(()=>import('./inbox'));
const LiveCounter=lazy(()=>import('./live-counter'));
const TrainingProgress=lazy(()=>import('./progress'));
const WeeklyCalendar=lazy(()=>import('./calendar'));
const Changes=lazy(()=>import('./changes').then(m=>({default:m.Changes})));
const MemberQR=lazy(()=>import('./checkin').then(m=>({default:m.MemberQR})));
const Scanner=lazy(()=>import('./checkin').then(m=>({default:m.Scanner})));

const cache=new QueryClient({defaultOptions:{queries:{retry:false}}});
function MemberDirectory({members}:{members:Workspace['members']}) {
  const [query,setQuery]=useState('');
  const collate=(value:string)=>value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
  const needle=collate(query.trim());
  const matches=members.filter(m=>collate(m.user.name).includes(needle));
  return <Panel title="Danh sách hội viên"><label>Tìm theo tên hội viên<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {matches.map(m=><div className="row" key={m.id}><b>{m.user.name}</b></div>)}
    {!matches.length && <Empty>{needle?'Không tìm thấy hội viên khớp tên.':'Chưa có hội viên.'}</Empty>}</Panel>;
}
function Overview({data,team,coach,manager}:{data:Workspace;team:boolean;coach:boolean;manager:boolean}) {
  const active=data.contracts.filter(c=>c.status==='ACTIVE');
  const followUp=data.bookings.filter(b=>b.status==='NO_SHOW' || b.status==='AWAITING_MEMBER_CONFIRMATION');
  const metrics=team ? [['Hội viên',data.members.length],['Hợp đồng hoạt động',active.length],['Lịch PT đã đặt',data.bookings.filter(b=>b.status==='BOOKED').length]] :
    coach ? [['Lịch PT đã đặt',data.bookings.filter(b=>b.status==='BOOKED').length],['Lớp sắp dạy',data.classes.length],['Buổi hoàn tất',data.bookings.filter(b=>b.status==='COMPLETED').length]] :
    [['Gói đang tập',active.length],['Buổi PT khả dụng',active.reduce((s,c)=>s+c.available,0)],['Buổi đang giữ',active.reduce((s,c)=>s+c.held,0)]];
  return <><div className="metrics">{metrics.map(([label,value])=><div key={label} ref={scrollScene} data-light><span>{label}</span><strong className="metric-window"><span className="metric-reading" key={value}>{value}</span></strong></div>)}</div>
  {manager && <Panel title="Buổi PT cần theo dõi">{followUp.slice(0,5).map(b=><div key={b.id} className="row"><div><b>{b.member.user.name} · {b.trainer.name}</b><p>{date(b.startsAt)}</p></div><State value={b.status}/></div>)}
    {followUp.length===0 && <Empty>Chưa có buổi vắng mặt hoặc chờ hội viên xác nhận.</Empty>}
    <NavLink to="/lich-tuan">Mở lịch tuần</NavLink></Panel>}
  <Panel title="Lịch PT sắp tới">{data.bookings.filter(b=>b.status==='BOOKED' && Date.parse(b.startsAt)>Date.now()).sort((a,b)=>a.startsAt.localeCompare(b.startsAt)).slice(0,5).map(b=><div key={b.id} className="row"><div><b>{b.member.user.name} · {b.trainer.name}</b><p>{date(b.startsAt)}</p></div><State value={b.status}/></div>)}{!data.bookings.some(b=>b.status==='BOOKED' && Date.parse(b.startsAt)>Date.now()) && <Empty>Chưa có lịch PT sắp tới.</Empty>}</Panel>
  <Panel title="Lớp nhóm sắp tới">{data.classes.map(c=><div key={c.id} className="row"><div><b>{c.name}</b><p>{date(c.startsAt)} · {c.room.name}</p></div><span>{c._count.bookings}/{c.capacity} chỗ</span></div>)}{!data.classes.length && <Empty>Chưa có lớp trong lịch.</Empty>}</Panel></>;
}
function Club({actor,signOut}:{actor:Actor;signOut:()=>void}) {
  const {pathname}=useLocation();
  const staffNav = useNavGlide();
  const [selected,select]=useState(''),[error,setError]=useState('');
  const branches=useQuery({queryKey:['branches',actor.id],queryFn:()=>api<Named[]>('branches')});
  const branchId=selected || actor.profile?.branchId || actor.roles[0]?.branchId || branches.data?.[0]?.id || '';
  const workspace=useQuery({queryKey:['workspace',actor.id,branchId],enabled:!!branchId,refetchInterval:15000,queryFn:()=>api<Workspace>('workspace?branchId='+branchId)});
  const roles=actor.roles.filter(r=>r.branchId===branchId || r.role==='SUPER_ADMIN').map(r=>r.role);
  const team=roles.some(r=>['SALES','SUPER_ADMIN','BRANCH_MANAGER'].includes(r));
  const coach=roles.includes('TRAINER'), manager=roles.some(r=>['SUPER_ADMIN','BRANCH_MANAGER'].includes(r));
  const isMember=!!actor.profile && !team && !coach;
  const items=[{path:'/tong-quan',name:'Tổng quan',icon:LayoutDashboard},...(team?[{path:'/hoi-vien',name:'Hội viên',icon:UsersRound}]:[]),
    ...(team || actor.profile?[{path:'/hop-dong',name:team?'Hợp đồng':'Gói của tôi',icon:ClipboardList}]:[]),
    ...(team?[{path:'/check-in',name:'Quầy check-in',icon:ScanLine}]:[]),
    ...(actor.profile?[{path:'/qr',name:'QR của tôi',icon:QrCode}]:[]),
    {path:'/lich-pt',name:'Lịch PT',icon:CalendarDays},{path:'/lop-nhom',name:'Lớp nhóm',icon:Layers},
    {path:'/lich-tuan',name:'Lịch tuần',icon:CalendarDays},
    ...(actor.profile || manager?[{path:'/yeu-cau-goi',name:'Yêu cầu gói tập',icon:ClipboardList}]:[]),
    ...(actor.profile || manager || coach?[{path:'/tien-do',name:manager?'Phân công PT':coach?'Hồ sơ tập luyện':'Tiến độ',icon:Activity}]:[]),
    ...(manager?[{path:'/bao-cao',name:'Báo cáo chi nhánh',icon:BarChart3},{path:'/doi-soat',name:'Đối soát',icon:Wallet}]:[]),
    ...(isMember?[{path:'/thong-bao',name:'Thông báo',icon:Bell}]:[]),
    ...(manager || coach?[{path:'/tien-cong',name:'Tiền công PT',icon:Wallet}]:[])];
  const data=workspace.data;

  const screens:Record<string,React.ReactNode>=data?{
    '/tong-quan':<Overview {...{data,team,coach,manager}}/>,
    '/hoi-vien':<><AddMember key={branchId} branchId={branchId} refresh={workspace.refetch}/><MemberDirectory key={'members-'+branchId} members={data.members}/></>,
    '/hop-dong':<Contracts key={branchId} {...{data,actor,branchId,team,refresh:workspace.refetch}}/>,
    '/lich-pt':<Training key={branchId} {...{data,actor,branchId,coach,refresh:workspace.refetch}}/>,
    '/lich-tuan':<WeeklyCalendar key={branchId} {...{data,actor,branchId,refresh:workspace.refetch}}/>,
    '/yeu-cau-goi':<Changes key={branchId} {...{data,actor,branchId,refresh:workspace.refetch}}/>,
    '/lop-nhom':<><div className="quick"><Button asChild variant="secondary"><NavLink to="/lich-tuan">Mở lịch tuần và hàng chờ</NavLink></Button></div><Classes key={branchId} {...{data,actor,branchId,refresh:workspace.refetch}}/></>,
    '/qr':<MemberQR demo={actor.demo}/>,
    '/check-in':<><LiveCounter branchId={branchId} onChange={workspace.refetch}/><Scanner key={branchId} branchId={branchId} demo={actor.demo} refresh={()=>void workspace.refetch()}/><Panel title="Lượt vào cửa gần đây">{data.recentVisits.map(v=><div className="row" key={v.id}><b>{v.member.user.name}</b><span>{date(v.createdAt)}</span></div>)}{!data.recentVisits.length && <Empty>Chưa ghi nhận lượt vào cửa.</Empty>}</Panel></>,
    '/tien-do':<TrainingProgress key={branchId} actor={actor} branchId={branchId} mode={manager?'manager':coach?'trainer':'member'}/>,
    '/bao-cao':<BranchReport key={branchId} branchId={branchId}/>,
    '/doi-soat':<Finance key={branchId} branchId={branchId}/>,
    '/thong-bao':<Inbox/>,
    '/tien-cong':<Panel title="Khoản công đã ghi nhận">{data.commissions.map(c=><div className="row" key={c.id}><div><b>{c.trainer.name}</b><p>{date(c.createdAt)}</p></div><strong>{currency(c.amount)}</strong></div>)}{!data.commissions.length && <Empty>Chưa phát sinh tiền công.</Empty>}</Panel>
  }:{};
  if(isMember) return <MemberPortal name={actor.name} items={items} branches={branches.data || []} branchId={branchId} chooseBranch={select} refresh={data?()=>void workspace.refetch():undefined} busy={workspace.isFetching} signOut={()=>{void logout().then(signOut).catch((e:Error)=>setError(e.message))}}>
    {error && <p className="error" role="alert">{error}</p>}
    <Routes>{items.map(i=><Route key={i.path} path={i.path} element={<>
      <h1 key={i.path} className={i.path==='/tong-quan'?'mp-overview':undefined}>{i.name}</h1>
      {i.path==='/tong-quan' && <MemberHome data={data} name={actor.name} branchName={branches.data?.find(b=>b.id===branchId)?.name}/>}
      {i.path==='/qr'?<><p className="mp-qr-note">Đưa mã này cho lễ tân khi đến phòng tập. Mã sẽ tự làm mới.</p><MemberQR demo={actor.demo}/></>:
        branches.error || workspace.error ? <div role="alert" className="error">{(branches.error || workspace.error)?.message} <Button variant="secondary" onClick={()=>branches.error?void branches.refetch():void workspace.refetch()}>Thử lại</Button></div> :
        data?(i.path==='/tong-quan'?null:screens[i.path]):<p role="status">Đang tải dữ liệu…</p>}
    </>}/>)}<Route path="*" element={<Navigate to="/tong-quan" replace/>}/></Routes>
  </MemberPortal>;
  return <div className={'shell '+(actor.profile?'portal':'')}><aside><Brand/><nav className="club-glide" ref={staffNav} aria-label="Điều hướng chính">{items.map(i=><NavLink end key={i.path} to={i.path}><span className="club-nav-ink" aria-hidden="true"/><i.icon size={19}/>{i.name}</NavLink>)}</nav><div className="identity"><CircleUserRound/><div><b>{actor.name}</b><span>{labels[roles[0] || actor.roles[0]?.role]}</span></div></div></aside><div className="work"><header><div><Building2 size={18}/><span>{actor.profile?'Cổng hội viên':'Không gian nhân viên'}</span></div><Button variant="secondary" onClick={async()=>{try{await logout();signOut()}catch(e){setError((e as Error).message)}}}><LogOut size={15}/>Đăng xuất</Button></header>
  <main data-route={pathname}><div className="branch"><MapPin size={16}/><label>Chi nhánh <select value={branchId} onChange={e=>select(e.target.value)}>{branches.data?.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label></div>
  {data && <button className="reload" onClick={()=>void workspace.refetch()} disabled={workspace.isFetching}><RefreshCw size={14}/>Cập nhật</button>}{error && <p role="alert">{error}</p>}
  <Routes>{items.map(i=><Route key={i.path} path={i.path} element={<><h1 key={i.path}>{i.name}</h1>{branches.error || workspace.error ? <div role="alert" className="error">{(branches.error || workspace.error)?.message} <Button variant="secondary" onClick={()=>branches.error?void branches.refetch():void workspace.refetch()}>Thử lại</Button></div> : data?screens[i.path]:<p>Đang tải dữ liệu…</p>}</>}/>)}<Route path="*" element={<Navigate to="/tong-quan" replace/>}/></Routes></main></div></div>;
}
function App() {
  const location=useLocation();
  const client=useQueryClient();
  const [actor,setActor]=useState<Actor|null>(),[error,setError]=useState(''),[attempt,retry]=useState(0);
  useEffect(()=>{
    let active=true;
    setError('');
    restore().then(a=>{if(active)setActor(a)}).catch(()=>{if(active)setError('Không kết nối được máy chủ.')});
    function clear(){client.clear();setActor(null)}
    window.addEventListener('club-signed-out',clear);
    return ()=>{active=false;window.removeEventListener('club-signed-out',clear)};
  },[client,attempt]);
  if(error)return <main role="alert">{error} <Button onClick={()=>retry(attempt+1)}>Thử lại</Button></main>;
  if(actor===undefined)return <main role="status">Đang khôi phục phiên…</main>;
  if(!actor)return location.pathname==='/dang-nhap'
    ? <SignIn onSuccess={a=>{client.clear();setActor(a)}}/>
    : <Navigate to="/dang-nhap" replace state={{next:location.pathname+location.search}}/>;
  if(location.pathname==='/dang-nhap'){
    const next:unknown=location.state?.next;
    return <Navigate replace to={typeof next==='string' && next.startsWith('/') && !next.startsWith('//') && !next.includes(String.fromCharCode(92)) && !next.startsWith('/dang-nhap') ? next : '/tong-quan'}/>;
  }
  return <Routes>
    <Route path="/thanh-toan/:id/gia-lap" element={<OfflinePayment simulate={actor.demo}/>}/>
    <Route path="/thanh-toan/:id" element={<OfflinePayment/>}/>
    <Route path="*" element={<Club key={actor.id} actor={actor} signOut={()=>{client.clear();setActor(null)}}/>}/>
  </Routes>;
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={cache}><BrowserRouter><PointerLight/><Suspense fallback={<main>Đang mở màn hình…</main>}><Routes>
  <Route path="/" element={<PublicHome/>}/>
  <Route path="/demo/*" element={<Showcase/>}/>
  <Route path="*" element={<App/>}/>
</Routes></Suspense></BrowserRouter></QueryClientProvider>);
