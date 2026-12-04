import { requestRefresh } from './refresh-request';

export type Role = 'SUPER_ADMIN'|'BRANCH_MANAGER'|'SALES'|'TRAINER'|'MEMBER';
export type Actor = {id:string;name:string;roles:{role:Role;branchId:string}[];profile:{id:string;branchId:string}|null;demo:boolean};
export type Named = {id:string;name:string};
export type Person = {id:string;user:{name:string}};
export type Plan = Named & {kind:'PT'|'TERM'|'DAY';publicListing:boolean;price:number;sessions:number;months:number};
export type Contract = {id:string;planName:string;member:Person;kind:string;total:number;remaining:number;available:number;held:number;price:number;status:string;startsAt:string|null;endsAt:string|null;doorAccess:boolean;payment:{provider:string}|null};
export type Booking = {id:string;startsAt:string;endsAt:string;status:string;member:Person;trainer:{name:string}};
export type Group = Named & {capacity:number;startsAt:string;trainer:{name:string};room:{name:string};_count:{bookings:number};bookings:{id:string}[]};
export type Workspace = {members:Person[];plans:Plan[];contracts:Contract[];bookings:Booking[];classes:Group[];
  trainers:(Named & {availability:{weekday:number;fromMinute:number;toMinute:number}[]})[];
  commissions:{id:string;createdAt:string;amount:number;trainer:{name:string}}[];recentVisits:{id:string;createdAt:string;member:Person}[]};
export const currency=(v:number)=>new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(v);
export const date=(v:string)=>new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(v));
export const labels:Record<string,string>={ACTIVE:'Đang hoạt động',PENDING_PAYMENT:'Chờ thanh toán',BOOKED:'Đã đặt',AWAITING_MEMBER_CONFIRMATION:'Chờ hội viên xác nhận',COMPLETED:'Hoàn tất',EXPIRED:'Hết hạn',CANCELLED:'Đã hủy',FROZEN:'Bảo lưu',TRANSFERRED:'Đã chuyển',NO_SHOW:'Vắng mặt',
  SUPER_ADMIN:'Quản trị hệ thống',BRANCH_MANAGER:'Quản lý cơ sở',SALES:'Lễ tân',TRAINER:'Huấn luyện viên',MEMBER:'Hội viên'};

let access='';
let pending:Promise<boolean>|undefined;
async function request(path:string,body?:unknown,token=access) {
  return fetch('/api/v1/'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',
    headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});
}
function refreshAcrossNavigation(): Promise<string> {
  if (typeof SharedWorker === 'undefined') return requestRefresh();
  return new Promise((resolve, reject) => {
    const worker = new SharedWorker(new URL('./refresh.worker.ts', import.meta.url), {
      type: 'module', extendedLifetime: true,
    } as WorkerOptions);
    const fail = () => {
      worker.port.close();
      reject(new Error('Không kết nối được máy chủ.'));
    };
    worker.onerror = fail;
    worker.port.onmessageerror = fail;
    worker.port.onmessage = ({ data }) => {
      if (typeof data?.accessToken !== 'string') return fail();
      worker.port.close();
      resolve(data.accessToken);
    };
    worker.port.postMessage('refresh');
  });
}
async function refresh() {
  if (!pending) pending=refreshAcrossNavigation().then(token=>{
    access=token;
    return !!access;
  }).finally(()=>{pending=undefined});
  return pending;
}
async function read<T>(r:Response):Promise<T> {
  const json=await r.json().catch(()=>({message:'Không thể kết nối với API.'}));
  if (r.status===401) throw new SessionRejected(json.message || 'Vui lòng đăng nhập lại.');
  if (!r.ok) throw new Error(json.message || 'Yêu cầu thất bại.');
  return json;
}
class SessionRejected extends Error {}
export async function login(email:string,password:string) {
  access=(await read<{accessToken:string}>(await request('auth/login',{email,password},''))).accessToken;
}
export async function logout() { await read(await request('auth/logout',{}));access=''; }
export async function restore() {
  if (!await refresh()) return null;
  try {
    return await api<Actor>('me');
  } catch (error) {
    if (!(error instanceof SessionRejected)) throw error;
    access='';
    return null;
  }
}
export async function api<T>(path:string,body?:unknown):Promise<T> {
  const initial=access;
  let r=await request(path,body);
  if (r.status===401) {
    if ((initial!==access && access) || await refresh()) r=await request(path,body);
    else window.dispatchEvent(new Event('club-signed-out'));
  }
  return read<T>(r);
}

export const currentAccess=()=>access;
export async function downloadFile(path:string,body:unknown,filename:string){
  const initial=access;
  let r=await request(path,body);
  if(r.status===401 && ((initial!==access && access)||await refresh()))r=await request(path,body);
  if(!r.ok){await read(r);return}
  const url=URL.createObjectURL(await r.blob());
  const link=document.createElement('a');link.href=url;link.download=filename;link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),2000);
}
