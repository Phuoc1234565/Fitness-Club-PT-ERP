import { useState, type FormEvent } from 'react';
import { api, downloadFile, type Actor, type Contract } from './api';
import { Button } from './ui';

export function ContractDocuments({c,actor,branchId,refresh}:{c:Contract;actor:Actor;branchId:string;refresh:()=>unknown}){
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[open,setOpen]=useState(false),[success,setSuccess]=useState('');
  const canRefund=actor.demo && c.payment?.provider==='DEMO' && c.status==='ACTIVE' && actor.roles.some(r=>r.role==='SUPER_ADMIN'||(r.role==='BRANCH_MANAGER' && r.branchId===branchId));
  async function run(action:()=>Promise<unknown>){
    setBusy(true);setError('');setSuccess('');
    try{await action()}catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  function refund(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const reason=new FormData(e.currentTarget).get('reason');
    void run(async()=>{await api('finance/refunds/'+c.id,{reason});setOpen(false);setSuccess('Đã ghi hoàn tiền mô phỏng.');await refresh()});
  }
  return <div><div className="quick"><Button variant="secondary" disabled={busy} onClick={()=>void run(()=>downloadFile('documents/contracts/'+c.id,{},'nhip-club-hop-dong-'+c.id+'.pdf'))}>Tải hợp đồng PDF</Button>
    {canRefund && <Button variant="secondary" disabled={busy} type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>Hoàn tiền demo</Button>}</div>
    {canRefund && open && <form onSubmit={refund}><label>Lý do hoàn toàn bộ<input name="reason" required minLength={5} maxLength={300}/></label>
      <p className="muted">Chỉ dành cho gói chưa dùng, thu trong 24 giờ. Hợp đồng sẽ bị hủy, nhưng giữ lịch sử giao dịch.</p><Button disabled={busy}>Xác nhận hoàn tiền</Button></form>}
    {error && <p className="error" role="alert">{error}</p>}{success && <p role="status">{success}</p>}
  </div>
}
