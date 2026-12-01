import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, currency, date } from './api';
import { Button } from './ui';

const states={
  PENDING:['Chờ thanh toán','Kiểm tra lại trước thời điểm hết hạn.'],
  PAID:['Đã thanh toán','Mở hợp đồng để xem thời hạn gói đã kích hoạt.'],
  FAILED:['Thất bại','Về hợp đồng để kiểm tra hoặc tạo yêu cầu mới.'],
  EXPIRED:['Hết hạn','Về hợp đồng để tạo yêu cầu thanh toán mới.']
};
type RequestInfo={id:string;amount:number;state:keyof typeof states;expiresAt:string};
export function CreateRequest({contractId}:{contractId:string}) {
  const navigate=useNavigate();
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function create() {
    setBusy(true);setError('');
    try {
      const r=await api<RequestInfo>('contracts/'+contractId+'/payment-requests',{});
      navigate('/thanh-toan/'+r.id+'/gia-lap');
    } catch(e) {setError((e as Error).message)} finally {setBusy(false)}
  }
  return <><Button disabled={busy} onClick={()=>void create()}>Tạo yêu cầu thanh toán giả lập</Button>{error && <p role="alert">{error}</p>}</>;
}
export function OfflinePayment({simulate=false}:{simulate?:boolean}) {
  const {id}=useParams(), navigate=useNavigate();
  const path='payment-requests/'+id;
  const query=useQuery({queryKey:['payment-request',id],queryFn:()=>api<RequestInfo>(path),refetchInterval:5000,retry:false});
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const r=query.data;
  async function notify(outcome:string) {
    setBusy(true);setError('');
    try {
      await api(path+'/simulate',{outcome});
      await query.refetch();
      navigate('/thanh-toan/'+id);
    } catch(e) {setError((e as Error).message)} finally {setBusy(false)}
  }
  return <main className="panel"><h1>Thanh toán giả lập</h1>
    {query.isLoading && <p>Đang tra cứu yêu cầu…</p>}
    {(error || query.error) && <p role="alert">{error || query.error?.message}</p>}
    {r && <><p>{currency(r.amount)} · Hạn yêu cầu {date(r.expiresAt)}</p>
    <h2>{states[r.state][0]}</h2><p>{states[r.state][1]}</p>
    {simulate && r.state==='PENDING' && <div className="quick">
      <Button disabled={busy} onClick={()=>void notify('PAID')}>Mô phỏng thành công</Button>
      <Button disabled={busy} onClick={()=>void notify('FAILED')}>Mô phỏng thất bại</Button>
      <Button disabled={busy} onClick={()=>void notify('EXPIRED')}>Mô phỏng hết hạn</Button></div>}</>}
    {simulate && <p><Link to={'/thanh-toan/'+id}>Xem trạng thái yêu cầu</Link></p>}
    <Link to="/hop-dong">Về hợp đồng</Link></main>;
}
