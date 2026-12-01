import { useEffect,useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter,NavLink,Navigate,Route,Routes } from 'react-router-dom';
import { QueryClient,QueryClientProvider,useQuery,useQueryClient } from '@tanstack/react-query';
import { Building2, CircleUserRound, ClipboardList, LayoutDashboard, LogOut, MapPin, UsersRound, Wallet } from 'lucide-react';
import { api, currency, date, labels, logout, restore, type Actor,type Named,type Workspace } from './api';
import { Brand, Button, Empty, Panel, State } from './ui';
import { SignIn } from './access';
import './styles.css';

const cache=new QueryClient({defaultOptions:{queries:{retry:false}}});
function Overview({data,team,coach}:{data:Workspace;team:boolean;coach:boolean}) {
  const active=data.contracts.filter(c=>c.status==='ACTIVE');
  const metrics=team ? [['Hội viên',data.members.length],['Hợp đồng hoạt động',active.length],['Lịch PT đã đặt',data.bookings.filter(b=>b.status==='BOOKED').length]] :
    coach ? [['Lịch PT đã đặt',data.bookings.filter(b=>b.status==='BOOKED').length],['Lớp sắp dạy',data.classes.length],['Buổi hoàn tất',data.bookings.filter(b=>b.status==='COMPLETED').length]] :
    [['Gói đang tập',active.length],['Buổi PT khả dụng',active.reduce((s,c)=>s+c.available,0)],['Buổi đang giữ',active.reduce((s,c)=>s+c.held,0)]];
  return <><div className="metrics">{metrics.map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
  <Panel title="Lịch PT sắp tới">{data.bookings.filter(b=>b.status==='BOOKED' && Date.parse(b.startsAt)>Date.now()).sort((a,b)=>a.startsAt.localeCompare(b.startsAt)).slice(0,5).map(b=><div key={b.id} className="row"><div><b>{b.member.user.name} · {b.trainer.name}</b><p>{date(b.startsAt)}</p></div><State value={b.status}/></div>)}{!data.bookings.some(b=>b.status==='BOOKED' && Date.parse(b.startsAt)>Date.now()) && <Empty>Chưa có lịch PT sắp tới.</Empty>}</Panel>
  <Panel title="Lớp nhóm sắp tới">{data.classes.map(c=><div key={c.id} className="row"><div><b>{c.name}</b><p>{date(c.startsAt)} · {c.room.name}</p></div><span>{c._count.bookings}/{c.capacity} chỗ</span></div>)}{!data.classes.length && <Empty>Chưa có lớp trong lịch.</Empty>}</Panel></>;
}
function Club({actor,signOut}:{actor:Actor;signOut:()=>void}) {
  const [selected,select]=useState(''),[error,setError]=useState('');
  const branches=useQuery({queryKey:['branches',actor.id],queryFn:()=>api<Named[]>('branches')});
  const branchId=selected || actor.profile?.branchId || actor.roles[0]?.branchId || branches.data?.[0]?.id || '';
  const workspace=useQuery({queryKey:['workspace',actor.id,branchId],enabled:!!branchId,queryFn:()=>api<Workspace>('workspace?branchId='+branchId)});
  const roles=actor.roles.filter(r=>r.branchId===branchId || r.role==='SUPER_ADMIN').map(r=>r.role);
  const team=roles.some(r=>['SALES','SUPER_ADMIN','BRANCH_MANAGER'].includes(r));
  const coach=roles.includes('TRAINER'), manager=roles.some(r=>['SUPER_ADMIN','BRANCH_MANAGER'].includes(r));
  const items=[{path:'/',name:'Tổng quan',icon:LayoutDashboard},...(team?[{path:'/hoi-vien',name:'Hội viên',icon:UsersRound}]:[]),
    ...(team || actor.profile?[{path:'/hop-dong',name:team?'Hợp đồng':'Gói của tôi',icon:ClipboardList}]:[]),
    ...(manager || coach?[{path:'/tien-cong',name:'Tiền công PT',icon:Wallet}]:[])];
  const data=workspace.data;
  const screens:Record<string,React.ReactNode>=data?{
    '/':<Overview data={data} team={team} coach={coach}/>,
    '/hoi-vien':<Panel title="Danh sách hội viên">{data.members.map(m=><div className="row" key={m.id}><b>{m.user.name}</b></div>)}{!data.members.length && <Empty>Chưa có hội viên.</Empty>}</Panel>,
    '/hop-dong':<Panel title="Danh sách hợp đồng">{data.contracts.map(c=><div className="row" key={c.id}><div><b>{c.planName}</b><p>{c.member.user.name} · {currency(c.price)}</p></div><State value={c.status}/></div>)}{!data.contracts.length && <Empty>Chưa có hợp đồng.</Empty>}</Panel>,
    '/tien-cong':<Panel title="Khoản công đã ghi nhận">{data.commissions.map(c=><div className="row" key={c.id}><div><b>{c.trainer.name}</b><p>{date(c.createdAt)}</p></div><strong>{currency(c.amount)}</strong></div>)}{!data.commissions.length && <Empty>Chưa phát sinh tiền công.</Empty>}</Panel>
  }:{};
  return <div className={'shell '+(actor.profile?'portal':'')}><aside><Brand/><nav aria-label="Điều hướng chính">{items.map(i=><NavLink end key={i.path} to={i.path}><i.icon size={19}/>{i.name}</NavLink>)}</nav><div className="identity"><CircleUserRound/><div><b>{actor.name}</b><span>{labels[roles[0] || actor.roles[0]?.role]}</span></div></div></aside><div className="work"><header><div><Building2 size={18}/><span>{actor.profile?'Cổng hội viên':'Không gian nhân viên'}</span></div><Button variant="secondary" onClick={async()=>{try{await logout();signOut()}catch(e){setError((e as Error).message)}}}><LogOut size={15}/>Đăng xuất</Button></header>
  <main><div className="branch"><MapPin size={16}/><label>Chi nhánh <select value={branchId} onChange={e=>select(e.target.value)}>{branches.data?.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label></div>
  {error && <p role="alert">{error}</p>}
  <Routes>{items.map(i=><Route key={i.path} path={i.path} element={<><h1>{i.name}</h1>{branches.error || workspace.error ? <div role="alert" className="error">{(branches.error || workspace.error)?.message} <Button variant="secondary" onClick={()=>branches.error?void branches.refetch():void workspace.refetch()}>Thử lại</Button></div> : data?screens[i.path]:<p>Đang tải dữ liệu…</p>}</>}/>)}<Route path="*" element={<Navigate to="/" replace/>}/></Routes></main></div></div>;
}
function App() {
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
  if(actor===undefined)return <main>Đang mở câu lạc bộ…</main>;
  if(!actor)return <SignIn onSuccess={a=>{client.clear();setActor(a)}}/>;
  return <Club key={actor.id} actor={actor} signOut={()=>{client.clear();setActor(null)}}/>;
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={cache}><BrowserRouter><App/></BrowserRouter></QueryClientProvider>);
