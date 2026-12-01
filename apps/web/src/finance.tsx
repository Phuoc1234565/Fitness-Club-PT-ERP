import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { Button, Empty, Panel } from './ui';
type Period={id:string;month:string;status:'DRAFT'|'APPROVED'|'PAID';lines:{id:string;name:string;kind:'SALES'|'PT';amount:string;count:number}[]};
const money=(s:string)=>new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(BigInt(s));
const previousMonth=()=>{const d=new Date(Date.now()+25200000);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-1);return d.toISOString().slice(0,7)};
const label={DRAFT:'Bản nháp',APPROVED:'Đã duyệt',PAID:'Đã ghi chi trả'};
export default function Finance({branchId}:{branchId:string}){
  const q=useQuery({queryKey:['settlements',branchId],queryFn:()=>api<Period[]>('finance/settlements?'+new URLSearchParams({branchId}))});
  const [pending,setPending]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
  async function act(path:string,body:unknown,message:string){
    setPending(true);setError('');setSuccess('');
    try{await api(path,body);await q.refetch();setSuccess(message)}
    catch(e){setError((e as Error).message)}finally{setPending(false)}
  }
  function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();void act('finance/settlements',{branchId,month:new FormData(e.currentTarget).get('month')},'Đã mở kỳ đối soát.')}
  return <Panel title="Đối soát theo tháng"><p className="muted">Chốt theo tháng đã kết thúc (giờ Việt Nam). Khoản Sales: 3% cho 10 triệu đầu mỗi tháng tại chi nhánh và 5% phần vượt ngưỡng. Hoàn tiền đảo đúng hoa hồng đã ghi, không tính lại bậc.</p>
    <form onSubmit={submit}><label>Tháng đối soát<input name="month" type="month" required defaultValue={previousMonth()}/></label><Button disabled={pending}>Lập kỳ đối soát</Button></form>
    {error && <p className="error" role="alert">{error}</p>}{success && <p role="status">{success}</p>}
    {q.isPending && <p role="status">Đang tải…</p>}{q.isError && <p className="error" role="alert">{q.error.message}</p>}{q.data?.length===0 && <Empty>Chưa lập kỳ nào.</Empty>}
    {q.data?.map(p=><section className="panel" key={p.id}><div className="row"><h3>{p.month} · {label[p.status]}</h3>{p.status!=='PAID' && <Button disabled={pending} onClick={()=>void act('finance/settlements/'+p.id+'/advance',{status:p.status==='DRAFT'?'APPROVED':'PAID'},p.status==='DRAFT'?'Đã duyệt kỳ.':'Đã ghi nhận chi trả.')}>{p.status==='DRAFT'?'Duyệt kỳ':'Ghi nhận đã chi'}</Button>}</div>
      {!p.lines.length && <Empty>Không có khoản phát sinh trong kỳ.</Empty>}
      {p.lines.map(l=><div className="row" key={l.kind+':'+l.id}><b>{l.name} · {l.kind==='PT'?'Tiền công PT':'Hoa hồng Sales'}</b><span>{l.count} bút toán · {money(l.amount)}</span></div>)}
    </section>)}</Panel>
}
