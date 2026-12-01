import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, downloadFile } from './api';
import { Button, Panel } from './ui';
import './branch-report.css';

type Report={branch:string;from:string;to:string;activeMembers:number;expiringContracts:number;collectedVnd:string;refundedVnd:string;netVnd:string;renewedContracts:number;eligibleRenewals:number;paidCount:number;visits:number;perHour:{hour:number;count:number}[]};
const iso=(offset=0)=>new Date(Date.now()+(7*60*60*1000)+offset*86400000).toISOString().slice(0,10);
function csvCell(value:string|number){
  const s=String(value);return '"'+(/^[=+\-@\t\r]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
}
function exportReport(r:Report){
  const rows=[['Chi nhánh',r.branch],['Từ ngày',r.from],['Đến ngày',r.to],
    ['Hội viên đủ quyền vào cửa hiện tại',r.activeMembers],['Gói sắp hết hạn trong 7 ngày',r.expiringContracts],
    ['Thu mô phỏng (VND)',r.collectedVnd],['Hoàn mô phỏng (VND)',r.refundedVnd],['Thu ròng (VND)',r.netVnd],['Gia hạn',r.renewedContracts+'/'+r.eligibleRenewals],['Lượt check-in thành công',r.visits],
    ['Giờ Việt Nam','Lượt check-in'],...r.perHour.map(x=>[x.hour+':00',x.count])];
  const url=URL.createObjectURL(new Blob(['\uFEFF',rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='nhip-club-'+r.from+'_'+r.to+'.csv';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export default function BranchReport({branchId}:{branchId:string}){
  const [range,setRange]=useState(()=>({from:iso(-29),to:iso()}));
  const q=useQuery({queryKey:['branch-report',branchId,range],queryFn:()=>api<Report>('reports/branch?'+new URLSearchParams({branchId,...range}))});
  function change(e:FormEvent<HTMLFormElement>){e.preventDefault();const data=new FormData(e.currentTarget);setRange({from:String(data.get('from')),to:String(data.get('to'))})}
  const r=q.data;
  const [downloading,setDownloading]=useState(false),[error,setError]=useState('');
  async function save(format:'pdf'|'xlsx'){
    if(!r)return;
    setError('');setDownloading(true);
    try{await downloadFile('documents/branch-report/'+format,{branchId,from:r.from,to:r.to},'nhip-club-bao-cao-'+r.from+'_'+r.to+'.'+format)}
    catch(e){setError((e as Error).message)}finally{setDownloading(false)}
  }
  const metrics=r?[
    ['Đã thu mô phỏng',new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(BigInt(r.collectedVnd))],
    ['Đã hoàn mô phỏng',new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(BigInt(r.refundedVnd))],['Thu ròng',new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(BigInt(r.netVnd))],
    ['Gia hạn trong 30 ngày',r.eligibleRenewals?r.renewedContracts+'/'+r.eligibleRenewals:'Chưa đủ dữ liệu'],
    ['Check-in thành công',r.visits],['Hội viên có quyền vào cửa',r.activeMembers],['Gói sắp hết hạn (7 ngày)',r.expiringContracts]
  ]:[];
  const max=Math.max(1,...(r?.perHour.map(x=>x.count) ?? []));
  return <><Panel title="Bộ lọc thời gian"><form onSubmit={change}><div className="cols"><label>Từ ngày<input name="from" type="date" required defaultValue={range.from}/></label><label>Đến ngày<input name="to" type="date" required defaultValue={range.to}/></label></div><div className="quick"><Button>Xem báo cáo</Button>{r && <><Button type="button" variant="secondary" onClick={()=>exportReport(r)}>Tải CSV</Button><Button type="button" variant="secondary" disabled={downloading} onClick={()=>void save('xlsx')}>Tải Excel</Button><Button type="button" variant="secondary" disabled={downloading} onClick={()=>void save('pdf')}>Tải PDF</Button></>}</div></form>{error && <p className="error" role="alert">{error}</p>}<p className="muted">Tối đa 93 ngày, theo giờ Việt Nam. Ô hội viên và gói sắp hết hạn là số tại thời điểm hiện tại.</p></Panel>
    {q.isPending?<p role="status">Đang tổng hợp…</p>:q.isError?<p className="error" role="alert">{q.error.message}</p>:r && <>
      <section className="gp-report-metrics">{metrics.map(([name,value])=><div key={name}><span>{name}</span><b>{value}</b></div>)}</section>
      <Panel title="Lượt vào cửa theo giờ"><p className="muted">Chỉ tính lượt check-in thành công. Khoản thu và hoàn đều là mô phỏng. Tỷ lệ gia hạn tính trên gói thời hạn có quyền vào cửa, hết hạn trong bộ lọc và đã qua đủ 30 ngày quan sát. Gói mới phải được mua tại cùng chi nhánh trong 30 ngày sau khi gói cũ hết hạn.</p>
        <ul className="gp-bars" aria-label="Số lượt theo từng giờ">{r.perHour.map(x=><li key={x.hour}><span>{String(x.hour).padStart(2,'0')}:00</span><progress value={x.count} max={max} aria-label={x.hour+':00'}/><b>{x.count}</b></li>)}</ul>
      </Panel></>}
  </>;
}
