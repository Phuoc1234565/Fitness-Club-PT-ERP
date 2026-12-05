import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { api, currentAccess } from './api';

export default function LiveCounter({branchId,onChange}:{branchId:string;onChange:()=>void}){
  useEffect(()=>{
    const socket=io(import.meta.env.VITE_SOCKET_ORIGIN || window.location.origin, {path:'/api/socket.io',transports:['websocket'],auth:cb=>cb({token:currentAccess(),branchId})});
    socket.on('visits-changed',onChange);
    const reconnect=()=>{void api('me').then(()=>{if(!socket.connected)socket.connect()}).catch(()=>{})};
    socket.on('disconnect',reason=>{if(reason==='io server disconnect')reconnect()});
    const timer=setInterval(()=>{if(!socket.connected)reconnect()},30_000);
    return()=>{clearInterval(timer);socket.disconnect()};
  },[branchId,onChange]);
  return null;
}
