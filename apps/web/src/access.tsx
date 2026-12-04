import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowUpRight, LoaderCircle } from 'lucide-react';
import { api, login, type Actor } from './api';
import { Brand, Button } from './ui';
import { scrollScene } from './scroll-scene';
import { ActivityTrail } from './interactive-motion';
const schema=z.object({email:z.email('Nhập địa chỉ email hợp lệ.'),password:z.string().min(1,'Nhập mật khẩu.')});
export function SignIn({onSuccess}:{onSuccess:(a:Actor)=>void}){
  const form=useForm<z.infer<typeof schema>>({resolver:zodResolver(schema)});
  const [error,setError]=useState('');
  return <main className="login"><div ref={scrollScene} className="login-art" data-light><ActivityTrail/><Brand/><div className="track" aria-hidden="true">{Array.from({length:7},(_,i)=><i key={i} style={{inset:i*17}}/>)}</div><div className="login-caption"><p>FITNESS CLUB & PT ERP</p><h1>Quản lý<br/>câu lạc bộ<span>.</span></h1></div></div><div className="login-side"><form noValidate onSubmit={form.handleSubmit(async v=>{
    setError('');try{await login(v.email,v.password);onSuccess(await api<Actor>('me'));}catch(e){setError((e as Error).message)}
  })}><Link to="/" className="muted">← Về trang chủ Nhịp Club</Link><h2>Đăng nhập</h2><p className="muted">Dùng tài khoản nhân viên hoặc hội viên của bạn.</p>
  <label>Email<input autoComplete="username" type="email" {...form.register('email')}/></label><small>{form.formState.errors.email?.message}</small>
  <label>Mật khẩu<input autoComplete="current-password" type="password" {...form.register('password')}/></label><small>{form.formState.errors.password?.message}</small>
  {error && <p role="alert" className="error">{error}</p>}
  <Button disabled={form.formState.isSubmitting} aria-busy={form.formState.isSubmitting}>
    {form.formState.isSubmitting
      ? <>Đang đăng nhập… <LoaderCircle className="login-spinner" size={17} aria-hidden="true"/></>
      : <>Đăng nhập <ArrowUpRight size={17} aria-hidden="true"/></>}
  </Button></form></div></main>
}
