import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { api, currentAccess, date } from './api';
import { Button, Empty, Panel } from './ui';

type Notice={id:string;title:string;body:string;readAt:string|null;createdAt:string};
export default function Inbox(){
  const q=useQuery({queryKey:['notifications'],queryFn:()=>api<{items:Notice[];unread:number}>('notifications'),refetchInterval:30_000});
  const refresh=q.refetch;
  const [pending,setPending]=useState(''),[error,setError]=useState('');
  useEffect(()=>{
    const socket=io(import.meta.env.VITE_SOCKET_ORIGIN || window.location.origin, {path:'/api/socket.io',transports:['websocket'],auth:cb=>cb({token:currentAccess()})});
    socket.on('notifications-changed',()=>void refresh());
    const reconnect=()=>{void refresh().then(()=>{if(!socket.connected)socket.connect()})};
    socket.on('disconnect',reason=>{if(reason==='io server disconnect')reconnect()});
    const timer=setInterval(()=>{if(!socket.connected)reconnect()},30_000);
    return()=>{clearInterval(timer);socket.disconnect()};
  },[refresh]);
  async function mark(id:string){
    setPending(id);setError('');
    try{await api('notifications/'+id+'/read',{});await refresh()}
    catch(e){setError((e as Error).message)}finally{setPending('')}
  }
  return <Panel title="Thông báo"><p className="muted">Nhắc lịch PT và lớp đã giữ chỗ trong vòng 1 giờ. Các tin đang hiển thị là thông tin tại lúc gửi; xem Lịch của tôi để biết cập nhật.</p>
    {error && <p className="error" role="alert">{error}</p>}
    {q.isPending && <p role="status">Đang tải thông báo…</p>}{q.isError && <p className="error" role="alert">{q.error.message}</p>}
    {q.data && <p aria-live="polite">{q.data.unread} chưa đọc</p>}
    {q.data?.items.length===0 && <Empty>Chưa có thông báo.</Empty>}
    {q.data?.items.map(n=><article className="row" key={n.id}><div><b>{n.title}</b><p>{n.body}</p><small>{date(n.createdAt)}</small></div>{!n.readAt && <Button variant="secondary" disabled={!!pending} onClick={()=>void mark(n.id)}>Đã đọc</Button>}</article>)}
  </Panel>
}
