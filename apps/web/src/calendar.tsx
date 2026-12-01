import {useEffect,useRef,useState} from 'react';
import FullCalendar from '@fullcalendar/react';
import timeGrid from '@fullcalendar/timegrid';
import list from '@fullcalendar/list';
import vi from '@fullcalendar/core/locales/vi';
import type {EventInput} from '@fullcalendar/core';
import {useQuery} from '@tanstack/react-query';
import {api,date,labels,type Actor,type Workspace} from './api';
import {Button,Empty,Panel} from './ui';
import './calendar.css';

type Props={actor:Actor;branchId:string;data:Workspace;refresh:()=>Promise<unknown>};
type Entry={startsAt:string;endsAt:string;trainerId:string;trainerName:string};
type Session=Entry & {id:string;name:string;room:string;capacity:number;remaining:number;cancelled:boolean;
  status:string|null;position:number|null;offerUntil:string|null;reason:string|null;attendees:{id:string;name:string}[]};
type PT=Entry & {id:string;memberName:string;own:boolean;status:string};
type Week={week:string;classes:Session[];pt:PT[];free:Entry[]};
const DAY=86400000, OFFSET=7*3600000;
const local=(d:Date|string)=>new Date(+new Date(d)+OFFSET).toISOString();
const ymd=(d:Date)=>d.toISOString().slice(0,10);
function currentWeek(){
  const today=new Date(local(new Date()));
  return ymd(new Date(+today-(today.getUTCDay()+6)%7*DAY));
}
const dayLabel=(ymd:string)=>new Intl.DateTimeFormat('vi-VN',{timeZone:'UTC',dateStyle:'medium'}).format(new Date(ymd));
const display=(s:Session)=>{
  if(s.cancelled)return 'Đã hủy lớp';
  if(s.status==='WAITING')return 'Đang chờ · vị trí '+s.position;
  if(s.status==='OFFERED')return 'Đang giữ suất cho bạn';
  if(s.status==='BOOKED')return 'Đã đặt';
  if(s.status==='NO_SHOW')return 'Vắng mặt';
  if(s.status==='EXPIRED')return 'Hết hạn giữ suất';
  if(s.status==='SKIPPED')return 'Đã bỏ qua';
  return s.remaining?'Còn chỗ':'Đầy';
};
const toUTC=(value:string)=>new Date(value+':00+07:00').toISOString();
type Run=(path:string,body:Record<string,unknown>,success:string)=>Promise<void>;
function ActionForm({session,booking,free,props,run,busy}:{session?:Session;booking?:PT;free?:Entry;props:Props;run:Run;busy:boolean}){
  const {actor,branchId,data}=props;
  const [action,choose]=useState(''),[reason,setReason]=useState(''),[when,setWhen]=useState(''),[target,setTarget]=useState('');
  const [person,setPerson]=useState(''),[contract,setContract]=useState('');
  const entry=session||booking||free;
  if(!entry)return null;
  const manager=actor.roles.some(r=>r.role==='SUPER_ADMIN'||(r.branchId===branchId && r.role==='BRANCH_MANAGER'));
  const operator=manager || actor.roles.some(r=>r.role==='TRAINER' && r.branchId===branchId && entry.trainerId===actor.id);
  const future=Date.parse(entry.startsAt)>Date.now(),ended=Date.parse(entry.endsAt)<=Date.now();
  const choices:{value:string;label:string}[]=[];
  function add(value:string,label:string){choices.push({value,label})}
  if(free && actor.profile)add('book-pt','Đặt PT');
  if(booking && booking.status==='BOOKED'){
    if(future && (booking.own || operator)){add('move','Đổi giờ PT');add('cancel','Hủy lịch PT')}
    if(ended && operator)add('no-show','Ghi nhận vắng mặt');
  }
  if(session && !session.cancelled){
    if(actor.profile && future){
      if(session.status==='WAITING')add('leave','Rời hàng chờ');
      else if(session.status==='OFFERED'){add('claim','Nhận suất');add('leave','Từ chối suất')}
      else if(session.status==='BOOKED'){add('cancel','Hủy chỗ');add('move','Đổi sang lớp khác')}
      else if(session.remaining)add('book','Đặt chỗ');
      else add('join','Vào hàng chờ');
    }
    if(operator){
      if(future){add('reschedule-class','Đổi giờ cả lớp');add('cancel-class','Hủy cả lớp')}
      if(session.attendees.length){
        if(future){add('staff-cancel','Hủy chỗ cho hội viên');add('staff-move','Đổi lớp cho hội viên')}
        if(ended)add('no-show','Ghi nhận hội viên vắng mặt');
      }
    }
  }
  const pick=choices.find(c=>c.value===action);
  const needsTime=action==='book-pt'||action==='reschedule-class'||(action==='move' && !!booking);
  const needsTarget=session && (action==='move'||action==='staff-move');
  const needsPerson=session && (action.startsWith('staff-')||action==='no-show');
  const choicesPt=data.contracts.filter(c=>c.member.id===actor.profile?.id && c.kind==='PT' && c.status==='ACTIVE' && c.available>0);
  async function submit(){
    if(!pick || !entry)return;
    const start=needsTime?toUTC(when):undefined;
    if(action==='book-pt'){await run('pt/bookings',{branchId,trainerId:entry.trainerId,contractId:contract,start},'Đã đặt buổi PT.');return}
    if(action==='book'){await run('classes/'+session!.id+'/bookings',{},'Đã đặt chỗ.');return}
    const path=session?'classes/'+session.id+'/action':'pt/bookings/'+booking!.id+'/action';
    await run(path,{action:action.replace('staff-',''),reason:reason.trim() || undefined,start,targetId:target || undefined,memberId:person || undefined},'Đã cập nhật lịch.');
  }
  return <Panel title={session?.name || (booking?'Lịch hẹn PT':'Giờ PT còn trống')}>
    <p>{date(entry.startsAt)} – {date(entry.endsAt)} · PT {entry.trainerName}</p>
    {booking && <p>{booking.memberName} · {labels[booking.status]}</p>}
    {session && <><p>{session.room} · Sức chứa {session.capacity} · Còn {session.remaining} chỗ</p><p>{display(session)}</p>
    {session.status==='OFFERED' && session.offerUntil && <p>Nhận suất trước {date(session.offerUntil)}</p>}
    {session.reason && <p>Lý do: {session.reason}</p>}</>}
    {choices.length>0 && <form onSubmit={e=>{e.preventDefault();void submit()}}><label>Thao tác<select value={pick?.value||''} required onChange={e=>{choose(e.target.value);setWhen(free?local(free.startsAt).slice(0,16):'');setPerson('');setTarget('');setReason('')}}><option value="">Chọn thao tác</option>{choices.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</select></label>
    {pick && <>{needsPerson && <label>Hội viên<select required value={person} onChange={e=>setPerson(e.target.value)}><option value="">Chọn hội viên</option>{session.attendees.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
    {needsTime && <label>Giờ mới (giờ Việt Nam)<input type="datetime-local" required value={when} min={free?local(free.startsAt).slice(0,16):undefined} max={free?local(new Date(Date.parse(free.endsAt)-3600000)).slice(0,16):undefined} onChange={e=>setWhen(e.target.value)}/></label>}
    {action==='book-pt' && <label>Gói PT<select required value={contract} onChange={e=>setContract(e.target.value)}><option value="">Chọn gói còn buổi</option>{choicesPt.map(c=><option key={c.id} value={c.id}>{c.planName} · {c.available} buổi</option>)}</select></label>}
    {needsTarget && <label>Lớp mới<select required value={target} onChange={e=>setTarget(e.target.value)}><option value="">Chọn lớp</option>{data.classes.filter(c=>c.id!==session.id).map(c=><option key={c.id} value={c.id}>{c.name} · {date(c.startsAt)}</option>)}</select></label>}
    {['cancel','move','staff-cancel','staff-move','no-show','cancel-class','reschedule-class'].includes(action) && <label>Lý do<input required={operator} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>}
    <Button disabled={busy}>{pick.label}</Button></>}</form>}
  </Panel>;
}

export default function WeeklyCalendar(props:Props){
  const [week,setWeek]=useState(currentWeek),[selected,select]=useState(''),[notice,setNotice]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [mobile,setMobile]=useState(()=>matchMedia('(max-width:760px)').matches);
  const details=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const mq=matchMedia('(max-width:760px)');
    const update=()=>setMobile(mq.matches);
    mq.addEventListener('change',update);return ()=>mq.removeEventListener('change',update);
  },[]);
  const q=useQuery({queryKey:['calendar',props.actor.id,props.branchId,week],queryFn:()=>api<Week>('calendar?branchId='+props.branchId+'&week='+week),refetchInterval:15000});
  function goto(next:string){setWeek(next);select('');setNotice('');setError('')}
  function shift(days:number){goto(ymd(new Date(Date.parse(week)+days*DAY)))}
  const snapshot=q.data;
  const session=snapshot?.classes.find(s=>'class-'+s.id===selected);
  const booking=snapshot?.pt.find(s=>'pt-'+s.id===selected);
  const free=snapshot?.free.find(s=>'free-'+s.trainerId+'-'+s.endsAt===selected);
  const events:EventInput[]=[];
  const add=(id:string,title:string,span:Entry,color:string)=>events.push({id,title,start:local(span.startsAt),end:local(span.endsAt),backgroundColor:color,borderColor:color});
  snapshot?.classes.forEach(s=>add('class-'+s.id,s.name+' · '+s.trainerName+' · '+s.remaining+'/'+s.capacity+' chỗ trống · '+display(s),s,s.cancelled?'#686e6a':'#306847'));
  snapshot?.pt.forEach(s=>add('pt-'+s.id,'PT '+s.trainerName+' · '+s.memberName+' · '+labels[s.status],s,'#35567a'));
  snapshot?.free.forEach(s=>add('free-'+s.trainerId+'-'+s.endsAt,'Giờ trống · '+s.trainerName,s,'#677354'));
  function show(id:string){select(id);setError('');setNotice('');requestAnimationFrame(()=>details.current?.focus())}
  async function run(path:string,body:Record<string,unknown>,success:string){
    setBusy(true);setError('');setNotice('');
    try{await api(path,body);setNotice(success)}catch(e){setError((e as Error).message)}
    finally{await Promise.all([q.refetch(),props.refresh()]);setBusy(false)}
  }
  return <div className="weekly"><div className="week-nav"><Button variant="secondary" onClick={()=>shift(-7)}>Tuần trước</Button><Button variant="secondary" onClick={()=>goto(currentWeek())}>Hôm nay</Button><Button variant="secondary" onClick={()=>shift(7)}>Tuần sau</Button></div>
    <Panel title={dayLabel(week)+' – '+dayLabel(ymd(new Date(Date.parse(week)+6*DAY)))}>
      {q.isPending?<p>Đang tải lịch…</p>:q.isError?<div role="alert">{q.error.message} <Button onClick={()=>void q.refetch()}>Thử lại</Button></div>:events.length===0?<Empty>Tuần này chưa có lịch hoặc giờ trống.</Empty>:
      <FullCalendar key={week+mobile} plugins={[timeGrid,list]} initialView={mobile?'listWeek':'timeGridWeek'} initialDate={week} locale={vi} firstDay={1}
        timeZone="UTC" now={()=>new Date(local(new Date()))} events={events} headerToolbar={false} allDaySlot={false} height="auto" scrollTime="06:00:00"
        slotMinTime={events.some(e=>String(e.start).slice(11,16)<'06:00')?'00:00':'06:00'} slotMaxTime={events.some(e=>String(e.end).slice(11,16)>'22:00' || String(e.end).slice(0,10)!==String(e.start).slice(0,10))?'24:00':'22:00'}
        eventTimeFormat={{hour:'2-digit',minute:'2-digit',hour12:false}} eventClick={e=>show(e.event.id)}
        eventDidMount={e=>{e.el.tabIndex=0;e.el.setAttribute('role','button');e.el.setAttribute('aria-label',e.event.title);e.el.addEventListener('keydown',key=>{if(key.key==='Enter'||key.key===' '){key.preventDefault();show(e.event.id)}})}}/>}
    </Panel><div ref={details} tabIndex={-1}>{notice && <p role="status" className="success">{notice}</p>}{error && <p role="alert" className="error">{error}</p>}
      <ActionForm key={selected} {...{session,booking,free,props,run,busy}}/></div></div>;
}
