import type {Page} from '@playwright/test';

// Drive the real scanner using frames from the QR displayed by the member.
export async function scanDisplayedQr(member:Page,desk:Page){
  const src=await member.getByRole('img',{name:'Mã QR vào cửa'}).getAttribute('src');
  if(!src)throw new Error('Chưa có ảnh QR.');
  await desk.evaluate(async src=>{
    const img=new Image();img.src=src;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=canvas.height=320;
    const ctx=canvas.getContext('2d')!;
    ctx.drawImage(img,0,0,320,320);
    const stream=canvas.captureStream(10);
    const timer=setInterval(()=>ctx.drawImage(img,0,0,320,320),100);
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>stream});
    window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
  },src);
  await desk.getByRole('button',{name:'Mở camera'}).click();
}
