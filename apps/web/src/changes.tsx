import {useState,type FormEvent} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api,date,type Actor,type Workspace} from './api';
import {Button,Panel,Empty} from './ui';

type Change={id:string;kind:string;state:string;startsAt:string|null;endsAt:string|null;recipientId:string|null;acceptedAt:string|null;
  recipientName?:string;reviewerName?:string;reason:string;decisionReason:string|null;reviewedAt:string|null;createdAt:string;contract:{planName:string;member:{user:{name:string}}}};
const states:Record<string,string>={PENDING:'Chờ xử lý',APPROVED:'Đã duyệt',REJECTED:'Đã từ chối'};
function status(r:Change){
  if(r.kind!=='FREEZE'||r.state!=='APPROVED')return states[r.state];
  if(Date.parse(r.startsAt!)>Date.now())return 'Đã duyệt · Sắp bảo lưu';
  return Date.parse(r.endsAt!)>Date.now()?'Đang bảo lưu':'Đã kết thúc bảo lưu';
}
const localDay=(at:number)=>new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short'}).format(at);
export function Changes({actor,branchId,data,refresh}:{actor:Actor;branchId:string;data:Workspace;refresh:()=>Promise<unknown>}){
  const [kind,setKind]=useState('FREEZE'),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
  const query=useQuery({queryKey:['changes',actor.id,branchId],queryFn:()=>api<Change[]>('changes?branchId='+branchId),refetchInterval:15000});
  const canReview=actor.roles.some(r=>r.role==='SUPER_ADMIN'||r.role==='BRANCH_MANAGER'&&r.branchId===branchId);
  const contracts=data.contracts.filter(c=>c.member.id===actor.profile?.id && c.status==='ACTIVE');
  async function send(path:string,body:unknown){
    setBusy(true);setError('');setNotice('');
    try{await api(path,body);await Promise.all([refresh(),query.refetch()]);setNotice('Đã ghi nhận thao tác.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const f=new FormData(e.currentTarget);
    void send('changes',{kind,contractId:f.get('contract'),reason:f.get('reason'),...(kind==='FREEZE'?{start:f.get('start'),end:f.get('end')}:{recipientEmail:f.get('email')})});
  }
  return <>{notice&&<p role="status" className="success">{notice}</p>}{error&&<p role="alert" className="error">{error}</p>}
  {actor.profile && <Panel title="Gửi yêu cầu thay đổi gói">{contracts.length?<form onSubmit={submit}><label>Gói áp dụng<select name="contract" required>{contracts.map(c=><option key={c.id} value={c.id}>{c.planName} · {c.id.slice(0,8)}</option>)}</select></label>
  <label>Loại yêu cầu<select value={kind} onChange={e=>setKind(e.target.value)}><option value="FREEZE">Bảo lưu</option><option value="TRANSFER">Chuyển nhượng</option></select></label>
  {kind==='FREEZE'?<><div className="cols"><label>Từ ngày<input type="date" name="start" required/></label><label>Đến hết ngày<input type="date" name="end" required/></label></div><p>Tính cả ngày đầu và ngày cuối theo giờ Việt Nam, tối đa 30 ngày mỗi yêu cầu.</p></>:<label>Email người nhận<input type="email" name="email" required/></label>}
  <label>Lý do yêu cầu<input name="reason" maxLength={500} required/></label><Button disabled={busy}>Gửi yêu cầu</Button></form>:<Empty>Chưa có gói đang hoạt động.</Empty>}</Panel>}
  <Panel title="Lịch sử yêu cầu">{query.isPending?<p>Đang tải yêu cầu…</p>:query.error?<p role="alert">{query.error.message} <Button onClick={()=>void query.refetch()}>Thử lại</Button></p>:!query.data?.length?<Empty>Chưa có yêu cầu.</Empty>:query.data.map(r=><article key={r.id} className="row"><div><b>{r.kind==='FREEZE'?'Bảo lưu':'Chuyển nhượng'} · {r.contract.planName}</b><p>{status(r)}</p><p>{r.contract.member.user.name} · {date(r.createdAt)} · {r.reason}</p>
  {r.startsAt&&r.endsAt&&<p>{localDay(Date.parse(r.startsAt))} đến hết {localDay(Date.parse(r.endsAt)-1)}</p>}
  {r.recipientId&&<p>Người nhận: {r.recipientName} · {r.acceptedAt?'Đã xác nhận '+date(r.acceptedAt):'Chờ xác nhận'}</p>}
  {r.reviewedAt&&<p>{r.reviewerName} · {date(r.reviewedAt)} · {r.decisionReason}</p>}
  {r.state==='PENDING'&&r.recipientId===actor.profile?.id&&!r.acceptedAt&&<Button disabled={busy} onClick={()=>void send('changes/'+r.id+'/accept',{})}>Xác nhận nhận gói</Button>}
  {canReview&&r.state==='PENDING'&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const button=(e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement;void send('changes/'+r.id+'/decision',{approve:button.value==='approve',reason:f.get('reason')})}}>
    <label>Lý do xử lý<input name="reason" required maxLength={500}/></label><div className="actions"><Button value="approve" disabled={busy}>Duyệt</Button><Button variant="secondary" value="reject" disabled={busy}>Từ chối</Button></div></form>}</div></article>)}</Panel></>;
}
