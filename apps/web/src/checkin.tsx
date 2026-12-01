import { useEffect,useRef,useState } from 'react';
import QRCode from 'qrcode';
import { Camera } from 'lucide-react';
import { api } from './api';
import { Button, Panel } from './ui';
export function MemberQR({demo}:{demo:boolean}) {
  const [qr,setQR]=useState<{src:string;token:string;deadline:number}|null>(null);
  const [left,setLeft]=useState(0),[error,setError]=useState(''),[attempt,retry]=useState(0);
  useEffect(()=>{
    let active=true, timer:ReturnType<typeof setTimeout>;
    async function issue() {
      setQR(null);setError('');
      try {
        const before=performance.now();
        const r=await api<{token:string;expiresAt:string;serverTime:string}>('check-in/tokens',{});
        const duration=Date.parse(r.expiresAt)-Date.parse(r.serverTime);
        const src=await QRCode.toDataURL(r.token,{width:240,margin:3});
        if(active){
          const deadline=before+duration;
          setQR({src,token:r.token,deadline});setLeft(Math.max(0,Math.ceil((deadline-performance.now())/1000)));
          timer=setTimeout(issue,Math.max(0,deadline-performance.now()));
        }
      } catch(e){if(active)setError((e as Error).message)}
    }
    void issue();return ()=>{active=false;clearTimeout(timer)};
  },[attempt]);
  useEffect(()=>{if(qr){const t=setInterval(()=>setLeft(Math.max(0,Math.ceil((qr.deadline-performance.now())/1000))),250);return ()=>clearInterval(t)}},[qr]);
  return <Panel title="QR của tôi"><div className="qr">{qr && left>0 ? <><img src={qr.src} alt="Mã QR vào cửa"/><strong>Còn {left} giây</strong>{demo && <label>Token thử tại quầy<input readOnly value={qr.token} onFocus={e=>e.target.select()}/></label>}</>:!error && <p>Đang lấy mã mới…</p>}
  {error && <><p className="error" role="alert">{error}</p><Button onClick={()=>retry(attempt+1)}>Lấy lại mã</Button></>}</div></Panel>;
}
export function Scanner({branchId,demo,refresh}:{branchId:string;demo:boolean;refresh:()=>void}) {
  const video=useRef<HTMLVideoElement>(null), stop=useRef<()=>void>(()=>{}), generation=useRef(0);
  const [token,setToken]=useState(''),[camera,setCamera]=useState(false),[busy,setBusy]=useState(false);
  const [message,setMessage]=useState(''),[ok,setOk]=useState(false);
  const [photo,setPhoto]=useState('');
  useEffect(()=>()=>{generation.current++;stop.current()},[]);
  async function scan(value:string) {
    setBusy(true);setMessage('');setPhoto('');
    try{const r=await api<{name:string;photoPath:string|null}>('check-in/scan',{branchId,token:value});setOk(true);setPhoto(r.photoPath || '');setMessage('Đã vào cửa · '+r.name);setToken('');refresh()}
    catch(e){setOk(false);setMessage((e as Error).message)}finally{setBusy(false)}
  }
  async function start(){
    const current=++generation.current;
    setCamera(true);setMessage('');
    try{
      const {BrowserQRCodeReader}=await import('@zxing/browser');
      if(current!==generation.current)return;
      let captured=false;
      const controls=await new BrowserQRCodeReader().decodeFromVideoDevice(undefined,video.current!, (result,_error,controls)=>{
        if(result && !captured && current===generation.current){captured=true;controls.stop();setCamera(false);void scan(result.getText())}
      });
      if(current!==generation.current)controls.stop();else stop.current=()=>controls.stop();
    }catch{if(current===generation.current){setCamera(false);setOk(false);setMessage('Không mở được camera. Kiểm tra thiết bị và quyền truy cập.')}}
  }
  return <Panel title="Quét mã hội viên"><video hidden={!camera} ref={video} muted playsInline/>
  {camera?<Button variant="secondary" onClick={()=>{generation.current++;stop.current();setCamera(false)}}>Tắt camera</Button>:<Button disabled={busy} onClick={start}><Camera size={17}/> Mở camera</Button>}
  {demo && <form onSubmit={e=>{e.preventDefault();void scan(token.trim())}}><label>Token thử tại quầy<input required value={token} onChange={e=>setToken(e.target.value)}/></label><Button variant="secondary" disabled={busy}>Kiểm tra mã</Button></form>}
  {message && <div role="status" className={ok?'success':'error'}>{ok && photo && <img width="88" height="88" className="rounded-lg mb-2" src={photo} alt="Ảnh hội viên để đối chiếu"/>}{message}</div>}</Panel>;
}
