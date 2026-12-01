import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, date, type Actor, type Named, type Person } from './api';
import { Button,Empty,Panel } from './ui';
import './progress.css';

type Mode='member'|'trainer'|'manager';
type Roster={members:Person[];trainers:Named[];assignments:{id:string;memberId:string;trainerId:string}[]};
type Exercise={name:string;sets:number;reps:number;loadKg?:number;note?:string};
type Measurement={id:string;measuredAt:string;weightKg:number;fatPercent:number|null;muscleKg:number|null;bmi:number|null;visceralFat:number|null};
type ProgressData={measurements:Measurement[];workouts:{id:string;createdAt:string;title:string;exercises:Exercise[]}[]};
const fmt=(value:number|null,unit='')=>value===null?'—':new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(value)+unit;
const fields=[['fatPercent','Mỡ cơ thể (%)',0,100],['muscleKg','Cơ xương (kg)',0.01,999],['bmi','BMI',0.01,999],['visceralFat','Mỡ nội tạng (chỉ số)',0,100]] as const;
const calendarDate=(day:string)=>day.split('-').reverse().join('/');
function WeightChart({items}:{items:Measurement[]}){
  const rows=items.slice(0,12).reverse();
  if(rows.length<2)return null;
  const low=Math.min(...rows.map(x=>x.weightKg)),high=Math.max(...rows.map(x=>x.weightKg)),span=Math.max(high-low,0.1);
  const points=rows.map((x,i)=>({x:28+444*i/(rows.length-1),y:86-58*(x.weightKg-low)/span,key:x.id}));
  return <figure className="gp-figure"><figcaption>Cân nặng qua {rows.length} lần đo gần nhất</figcaption>
    <svg viewBox="0 0 500 112" role="img" aria-label="Đường theo dõi cân nặng, số đo chi tiết nằm trong lịch sử bên dưới">
      <path d="M28 28H472M28 57H472M28 86H472" fill="none" stroke="#c8d9c9"/>
      <polyline points={points.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke="#227052" strokeWidth="3"/>
      {points.map(p=><circle key={p.key} cx={p.x} cy={p.y} r={4} fill="#227052"/>)}
    </svg><div><span>{calendarDate(rows[0].measuredAt)}</span><span>{calendarDate(rows.at(-1)!.measuredAt)}</span></div></figure>;
}

export default function TrainingProgress({actor,branchId,mode}:{actor:Actor;branchId:string;mode:Mode}){
  const [selected,setSelected]=useState(''),[trainerId,setTrainer]=useState(''),[lines,setLines]=useState(1),[notice,setNotice]=useState(''),[error,setError]=useState(''),[saving,setSaving]=useState(false);
  const roster=useQuery({queryKey:['progress-roster',actor.id,branchId],enabled:mode!=='member',queryFn:()=>api<Roster>('progress/roster?branchId='+branchId)});
  const memberId=mode==='member'?actor.profile?.id:roster.data?.members.find(m=>m.id===selected)?.id || roster.data?.members[0]?.id;
  const data=useQuery({queryKey:['private-progress',actor.id,branchId,memberId],enabled:!!memberId && mode!=='manager',queryFn:()=>api<ProgressData>('progress?branchId='+branchId+'&memberId='+memberId)});
  async function save(path:string,payload:unknown,message:string){
    setSaving(true);setNotice('');setError('');
    try{await api(path,payload);await (mode==='manager'?roster.refetch():data.refetch());setNotice(message)}
    catch(e){setError((e as Error).message)}finally{setSaving(false)}
  }
  function form(e:FormEvent<HTMLFormElement>){e.preventDefault();return new FormData(e.currentTarget)}
  const msgs=<>{error && <p role="alert" className="error">{error}</p>}{notice && <p role="status" className="success">{notice}</p>}</>;
  if(mode!=='member' && roster.isPending)return <p role="status">Đang tải danh sách…</p>;
  if(mode!=='member' && roster.isError)return <p role="alert" className="error">{roster.error.message}</p>;
  if(mode==='manager')return <>{msgs}<Panel title="Phân công huấn luyện viên">
    <p className="muted">Chỉ phân quyền cho PT được chỉ định. Màn hình quản lý này không hiển thị số đo hay giáo án.</p>
    <form onSubmit={e=>{form(e);if(memberId && trainerId)void save('progress/assignments',{branchId,memberId,trainerId,enabled:true},'Đã phân công PT.')}}>
      <div className="cols"><label>Hội viên<select required value={memberId || ''} onChange={e=>setSelected(e.target.value)}>{!memberId && <option value="">Chưa có hội viên</option>}{roster.data?.members.map(m=><option value={m.id} key={m.id}>{m.user.name}</option>)}</select></label>
      <label>Huấn luyện viên<select required value={trainerId} onChange={e=>setTrainer(e.target.value)}><option value="">Chọn PT</option>{roster.data?.trainers.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label></div>
      <Button disabled={saving || !memberId || !trainerId}>Lưu phân công</Button>
    </form></Panel><Panel title="Phân công hiện tại">{roster.data?.assignments.map(a=><div className="row" key={a.id}><span>{roster.data?.members.find(m=>m.id===a.memberId)?.user.name} · {roster.data?.trainers.find(t=>t.id===a.trainerId)?.name}</span><Button variant="secondary" disabled={saving} onClick={()=>void save('progress/assignments',{branchId,memberId:a.memberId,trainerId:a.trainerId,enabled:false},'Đã thu hồi quyền của PT.')}>Thu hồi</Button></div>)}{!roster.data?.assignments.length && <Empty>Chưa có phân công tại chi nhánh.</Empty>}</Panel></>;
  if(!memberId)return <Panel title="Hồ sơ tập luyện"><Empty>Chưa có hội viên được phân công tại chi nhánh này.</Empty></Panel>;
  const addMeasure=(e:FormEvent<HTMLFormElement>)=>{
    const f=form(e),extra=Object.fromEntries(fields.filter(([key])=>String(f.get(key) || '').length).map(([key])=>[key,Number(f.get(key))]));
    void save('progress/measurements',{branchId,memberId,measuredAt:f.get('measuredAt'),weightKg:Number(f.get('weightKg')),...extra},'Đã lưu lần đo.');
  };
  const addWorkout=(e:FormEvent<HTMLFormElement>)=>{
    const f=form(e);
    const exercises=Array.from({length:lines},(_,i)=>({
      name:String(f.get('name'+i)),sets:Number(f.get('sets'+i)),reps:Number(f.get('reps'+i)),
      loadKg:f.get('load'+i)===''?undefined:Number(f.get('load'+i)),note:String(f.get('note'+i) || '')
    }));
    void save('progress/workouts',{branchId,memberId,title:f.get('title'),exercises},'Đã lưu giáo án.');
  };
  return <div className="gp-wrap">{msgs}{mode==='trainer' && <>
    <Panel title="Hội viên phụ trách"><label>Chọn hội viên<select value={memberId} onChange={e=>{setSelected(e.target.value);setError('');setNotice('')}}>{roster.data?.members.map(m=><option key={m.id} value={m.id}>{m.user.name}</option>)}</select></label></Panel>
    <Panel title="Nhập chỉ số InBody"><form onSubmit={addMeasure}><div className="cols"><label>Ngày đo<input name="measuredAt" type="date" required/></label><label>Cân nặng (kg)<input name="weightKg" type="number" min="0.01" max={999} step="0.01" required/></label>{fields.map(([key,label,min,max])=><label key={key}>{label}<input name={key} type="number" min={min} max={max} step="0.01"/></label>)}</div><Button disabled={saving}>Lưu lần đo</Button></form></Panel>
    <Panel title="Tạo giáo án"><form onSubmit={addWorkout}><label>Tên giáo án<input name="title" required minLength={2} maxLength={90}/></label>
      {Array.from({length:lines},(_,i)=><fieldset className="gp-exercise" key={i}><legend>Bài {i+1}</legend><div className="cols"><label>Tên bài<input name={'name'+i} required minLength={2} maxLength={90}/></label><label>Hiệp<input name={'sets'+i} type="number" min={1} max={50} required/></label><label>Lần / hiệp<input name={'reps'+i} type="number" min={1} max={1000} required/></label><label>Mức tạ (kg)<input name={'load'+i} type="number" min={0} max={999} step="0.01"/></label><label>Ghi chú<input name={'note'+i} maxLength={250}/></label></div></fieldset>)}
      <div className="quick"><Button type="button" variant="secondary" disabled={lines>=10} onClick={()=>setLines(lines+1)}>Thêm bài</Button>{lines>1 && <Button type="button" variant="secondary" onClick={()=>setLines(lines-1)}>Bỏ bài cuối</Button>}<Button disabled={saving}>Lưu giáo án</Button></div>
    </form></Panel></>}
    <Panel title="Lịch sử chỉ số"><p className="muted">Dữ liệu theo dõi tập luyện, không phải chẩn đoán sức khỏe.</p>
      {data.isPending?<p role="status">Đang tải số đo…</p>:data.isError?<p role="alert" className="error">{data.error.message}</p>:data.data.measurements.length?<><WeightChart items={data.data.measurements}/><ul className="gp-records">{data.data.measurements.map(x=><li key={x.id}><b>{calendarDate(x.measuredAt)}</b><span>Cân nặng {fmt(x.weightKg,' kg')}</span><span>Mỡ {fmt(x.fatPercent,'%')}</span><span>Cơ xương {fmt(x.muscleKg,' kg')}</span><span>BMI {fmt(x.bmi)}</span><span>Mỡ nội tạng {fmt(x.visceralFat)}</span></li>)}</ul></>:<Empty>Chưa có lần đo. PT phụ trách có thể thêm dữ liệu.</Empty>}
    </Panel>
    <Panel title="Giáo án tập luyện">{data.data?.workouts.map(p=><details className="gp-plan" key={p.id}><summary>{p.title} <span className="muted">· {date(p.createdAt)}</span></summary><ul>{p.exercises.map((x,i)=><li key={i}><b>{x.name}</b> · {x.sets} hiệp × {x.reps} lần{x.loadKg!==undefined?' · '+fmt(x.loadKg,' kg'):''}{x.note && <p>{x.note}</p>}</li>)}</ul></details>)}{data.data && !data.data.workouts.length && <Empty>Chưa có giáo án.</Empty>}</Panel>
  </div>;
}
