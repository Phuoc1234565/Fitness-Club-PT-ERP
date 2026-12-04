import { ContractDocuments } from './contract-documents';
import { CreateRequest } from './offline-payment';
import { useState, type FormEvent } from 'react';
import { api, currency, date, type Actor, type Workspace } from './api';
import { Button,Empty,Panel,State } from './ui';
type Props={data:Workspace;actor:Actor;branchId:string;refresh:()=>Promise<unknown>};
function useAction(refresh:Props['refresh']){
  const [pending,setPending]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  async function act(path:string,body:unknown,success:string) {
    if(pending)return;
    setPending(true);setMessage('');setError('');
    try{await api(path,body);await refresh();setMessage(success)}catch(e){setError((e as Error).message)}finally{setPending(false)}
  }
  const notice=error?<p role="alert" className="error">{error}</p>:message?<p role="status" className="success">{message}</p>:null;
  return {act,pending,notice};
}
function values(e:FormEvent<HTMLFormElement>){e.preventDefault();return new FormData(e.currentTarget)}
export function AddMember({branchId,refresh}:{branchId:string;refresh:Props['refresh']}){
  const {act,pending,notice}=useAction(refresh);
  return <Panel title="Đăng ký hội viên tại quầy">{notice}
    <form onSubmit={e=>{
      const f=values(e),form=e.currentTarget;
      const name=f.get('name'),email=f.get('email'),password=f.get('password');
      const input=form.elements.namedItem('password');
      if(input instanceof HTMLInputElement)input.value='';
      void act('members',{branchId,name,email,password},'Đã tạo hội viên. Bạn có thể lập hợp đồng cho tài khoản này.');
    }}>
      <div className="cols"><label>Họ và tên<input name="name" autoComplete="off" minLength={2} maxLength={90} required/></label>
      <label>Email đăng nhập<input name="email" type="email" autoComplete="off" required/></label>
      <label>Mật khẩu ban đầu<input name="password" type="password" minLength={10} maxLength={64} autoComplete="new-password" required/></label></div>
      <p className="muted">Để hội viên tự nhập mật khẩu tại quầy. Không dùng lại mật khẩu tài khoản khác.</p>
      <Button disabled={pending}>Tạo hội viên</Button>
    </form></Panel>;
}

export function Contracts({data,actor,branchId,refresh,team}:Props & {team:boolean}){
  const {act,pending,notice}=useAction(refresh);
  const [kind,setKind]=useState('PT');
  return <>{notice}{team && <Panel title="Lập hợp đồng"><form onSubmit={e=>{
    const f=values(e);void act('contracts',{branchId,memberId:f.get('member'),planId:f.get('plan')},'Đã lập hợp đồng chờ thanh toán.');
  }}><div className="cols"><label>Hội viên<select required name="member" defaultValue=""><option value="" disabled>Chọn hội viên</option>{data.members.map(m=><option key={m.id} value={m.id}>{m.user.name}</option>)}</select></label>
  <label>Gói tập<select required name="plan" defaultValue=""><option value="" disabled>Chọn gói tập</option>{data.plans.map(p=><option key={p.id} value={p.id}>{p.name} · {currency(p.price)}</option>)}</select></label></div><Button disabled={pending}>Lập hợp đồng</Button></form></Panel>}
  {team && <div className="panel"><details><summary>Tạo gói tập mới</summary><form onSubmit={e=>{
    const f=values(e);void act('plans',{branchId,name:f.get('name'),kind,sessions:kind==='PT'?Number(f.get('sessions')):0,months:kind==='DAY'?0:Number(f.get('months')),price:Number(f.get('price')),doorAccess:kind==='DAY'||f.has('door'),groupAccess:kind!=='DAY'&&f.has('group'),chain:kind!=='DAY'&&f.has('chain'),freezeAllowed:kind!=='DAY'&&f.has('freeze'),transferAllowed:kind!=='DAY'&&f.has('transfer'),publicListing:f.has('publicListing')},'Đã tạo gói tập.');
  }}><label>Tên gói<input name="name" required minLength={2} maxLength={100}/></label><div className="cols"><label>Loại gói<select value={kind} onChange={e=>setKind(e.target.value)}><option value="PT">Huấn luyện cá nhân</option><option value="TERM">Gói thời hạn</option><option value="DAY">Vé gym 1 ngày</option></select></label>
  {kind==='PT' && <label>Số buổi<input name="sessions" type="number" min={1} max={500} defaultValue={10} required/></label>}{kind!=="DAY" && <label>Thời hạn (tháng)<input type="number" name="months" min={1} max={36} defaultValue={3} required/></label>}<label>Giá (VND)<input name="price" type="number" min={1} max={2000000000} required/></label></div>
  {kind==="DAY" && <p className="muted">Vé có hiệu lực 24 giờ sau khi thu tiền, chỉ dùng để tự tập tại chi nhánh bán vé.</p>}<div className="checks">{kind!=="DAY" && <><label><input name="door" type="checkbox" defaultChecked/> Vào cửa</label><label><input name="group" type="checkbox" defaultChecked/> Lớp nhóm</label><label><input name="chain" type="checkbox"/> Toàn chuỗi</label><label><input name="freeze" type="checkbox" defaultChecked/> Bảo lưu</label><label><input name="transfer" type="checkbox" defaultChecked/> Chuyển nhượng</label></>}<label><input name="publicListing" type="checkbox"/> Hiện trên bảng giá công khai</label></div><Button disabled={pending}>Lưu gói tập</Button></form></details></div>}
  <Panel title="Danh sách hợp đồng">{data.contracts.map(c=><article className="row" key={c.id}><div><b>{c.planName}</b><p>{c.member.user.name} · {currency(c.price)}</p>
  {c.status==='ACTIVE' && !c.payment && <p>Chưa ghi nhận khoản thu trên hợp đồng này.</p>}
  {c.kind==='PT' && <p>Còn {c.remaining}/{c.total} buổi · Đang giữ {c.held} · Có thể đặt {c.available}</p>}{c.endsAt && <p>Hết hạn {date(c.endsAt)}</p>}</div><div className="actions"><State value={c.status}/>
  {team && c.status==='PENDING_PAYMENT' && actor.demo && <><Button disabled={pending} onClick={()=>void act('contracts/'+c.id+'/payments',{},'Đã thu tiền mô phỏng và kích hoạt hợp đồng.')}>Thu tiền mô phỏng</Button>
    <CreateRequest contractId={c.id}/></>}<ContractDocuments {...{c,actor,branchId,refresh}}/></div></article>)}{!data.contracts.length && <Empty>Chưa có hợp đồng.</Empty>}</Panel></>;
}

export function Training({data,actor,branchId,refresh,coach}:Props & {coach:boolean}){
  const {act,pending,notice}=useAction(refresh);
  const options=data.contracts.filter(c=>c.kind==='PT' && c.status==='ACTIVE' && c.available>0 && c.member.id===actor.profile?.id);
  const [chosen,setChosen]=useState('');
  const trainer=data.trainers.find(t=>t.id===chosen) || data.trainers[0];
  const days=['CN','T2','T3','T4','T5','T6','T7'];
  const hour=(m:number)=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  return <>{notice}{actor.profile && <Panel title="Đặt lịch PT">{options.length && trainer ? <form onSubmit={e=>{
    const f=values(e);void act('pt/bookings',{branchId,contractId:f.get('contract'),trainerId:trainer.id,start:new Date(String(f.get('time'))+':00+07:00').toISOString()},'Đã giữ một buổi cho lịch PT.');
  }}><div className="cols"><label>Gói PT<select name="contract">{options.map(c=><option key={c.id} value={c.id}>{c.planName} · {c.available} buổi khả dụng</option>)}</select></label>
  <label>Huấn luyện viên<select value={trainer.id} onChange={e=>setChosen(e.target.value)}>{data.trainers.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
  <label>Giờ tập (giờ Việt Nam)<input type="datetime-local" name="time" required/></label></div>
  <details><summary>Giờ làm việc của {trainer.name}</summary>{[...trainer.availability].sort((a,b)=>a.weekday-b.weekday || a.fromMinute-b.fromMinute).map(a=><p key={a.weekday+'-'+a.fromMinute}>{days[a.weekday]} · {hour(a.fromMinute)}–{hour(a.toMinute)}</p>)}</details>
  <Button disabled={pending}>Đặt buổi 60 phút</Button></form>:<Empty>{options.length?'Chi nhánh chưa có huấn luyện viên.':'Cần gói PT đang hoạt động và còn buổi khả dụng.'}</Empty>}</Panel>}
  <Panel title="Danh sách buổi PT">{data.bookings.map(b=><article className="row" key={b.id}><div><b>{date(b.startsAt)}</b><p>{b.member.user.name} · PT {b.trainer.name}</p>
  {coach && b.status==='AWAITING_MEMBER_CONFIRMATION' && <p>Đã đánh dấu dạy. Tiền công sẽ ghi khi hội viên xác nhận.</p>}</div><div className="actions"><State value={b.status}/>
  {coach && b.status==='BOOKED' && (new Date(b.endsAt)<=new Date() || actor.demo) && <Button disabled={pending} onClick={()=>{
    const early=Date.parse(b.endsAt)>Date.now();
    void act('pt/bookings/'+b.id+'/'+(early?'demo-complete':'trainer-complete'),{},'Đã gửi hội viên xác nhận.');
  }}>{Date.parse(b.endsAt)>Date.now()?'Mô phỏng đã dạy':'Đánh dấu đã dạy'}</Button>}
  {b.member.id===actor.profile?.id && b.status==='AWAITING_MEMBER_CONFIRMATION' && <Button disabled={pending} onClick={()=>void act('pt/bookings/'+b.id+'/member-confirm',{},'Đã hoàn tất buổi tập và ghi nhận tiền công.')}>Xác nhận đã tập</Button>}</div></article>)}{!data.bookings.length && <Empty>Chưa có lịch PT.</Empty>}</Panel></>;
}

export function Classes({data,actor,refresh}:Props) {
  const {act,pending,notice}=useAction(refresh);
  return <>{notice}<Panel title="Lịch lớp nhóm">{data.classes.map(c=><article className="row" key={c.id}><div><b>{c.name}</b><p>{date(c.startsAt)} · {c.room.name} · PT {c.trainer.name}</p><p>{c._count.bookings}/{c.capacity} chỗ đã đặt</p></div>
  {actor.profile && (c.bookings.length?<span className="state ACTIVE">Đã đặt chỗ</span>:c._count.bookings>=c.capacity?<span className="state">Đã đủ chỗ</span>:<Button disabled={pending} onClick={()=>void act('classes/'+c.id+'/bookings',{},'Đã đặt chỗ lớp nhóm.')}>Đặt chỗ</Button>)}</article>)}{!data.classes.length && <Empty>Chưa có lịch lớp tại cơ sở.</Empty>}</Panel></>;
}
