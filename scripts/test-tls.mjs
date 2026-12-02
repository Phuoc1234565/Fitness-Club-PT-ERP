import {spawnSync} from 'node:child_process';
import {createHash,X509Certificate} from 'node:crypto';
import {existsSync,mkdtempSync,readFileSync,rmSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:tls';
import net from 'node:net';

// Model the hosting edge on loopback. The byte stream also carries WebSocket upgrades.
export async function testTls(apiPort){
  const dir=mkdtempSync(join(tmpdir(),'nhip-gd7-tls-'));
  const key=join(dir,'key.pem'),cert=join(dir,'cert.pem');
  const cleanup=()=>{rmSync(key,{force:true});rmSync(cert,{force:true});rmdirSync(dir)};
  try{
    const gitOpenSSL=join(process.env.ProgramFiles || 'C:/Program Files','Git','usr','bin','openssl.exe');
    const exe=process.platform==='win32' && existsSync(gitOpenSSL)?gitOpenSSL:'openssl';
    const result=spawnSync(exe,['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1',
      '-addext','subjectAltName=IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'ignore'});
    if(result.status!==0)throw new Error('Cần OpenSSL để tạo chứng chỉ TLS tạm trên loopback.');
    const pem=readFileSync(cert);
    const spki=new X509Certificate(pem).publicKey.export({format:'der',type:'spki'});
    const pin=createHash('sha256').update(spki).digest('base64');
    const peers=new Set();
    const server=createServer({cert:pem,key:readFileSync(key)},client=>{
      const upstream=net.connect(apiPort,'127.0.0.1');
      const close=()=>{upstream.destroy();client.destroy()};
      client.on('error',close);upstream.on('error',close);
      client.on('close',close);upstream.on('close',close);
      client.pipe(upstream).pipe(client);
    });
    server.on('connection',socket=>{peers.add(socket);socket.once('close',()=>peers.delete(socket))});
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
    return {cert,pin,origin:'https://127.0.0.1:'+server.address().port,close:async()=>{
      for(const socket of peers)socket.destroy();
      await new Promise(resolve=>server.close(resolve));cleanup();
    }};
  }catch(error){cleanup();throw error}
}
