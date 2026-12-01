import assert from 'node:assert/strict';
const base='http://127.0.0.1:'+process.env.PORT+'/api/v1/';
export async function call(path:string,token='',body?:unknown) {
  const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{origin:process.env.WEB_ORIGIN!,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)});
  return {status:r.status,data:await r.json(),headers:r.headers};
}
export async function signIn(alias:string) {
  const r=await call('auth/login','',{email:alias+'@club.example',password:process.env.DEMO_PASSWORD});
  assert.equal(r.status,201);return r.data.accessToken as string;
}
