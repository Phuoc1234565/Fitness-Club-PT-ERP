import type { ReactNode, ButtonHTMLAttributes } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { Activity } from 'lucide-react';
import { labels } from './api';
const button=cva('btn',{variants:{variant:{default:'primary',secondary:'secondary'}}});
export function Button({asChild=false,variant='default',...props}:ButtonHTMLAttributes<HTMLButtonElement> & {asChild?:boolean;variant?:'default'|'secondary'}) {
  const Component=asChild?Slot:'button';
  return <Component {...props} className={button({variant,className:props.className})}/>;
}
export function Brand(){return <div className="brand"><span className="mark"><Activity size={25} strokeWidth={3}/></span>Nhịp Club</div>}
export function Panel({title,children}:{title:string;children:ReactNode}){return <section className="panel"><h2>{title}</h2>{children}</section>}
export function Empty({children}:{children:ReactNode}){return <p className="empty">{children}</p>}
export function State({value}:{value:string}){return <span className={'state '+value}>{labels[value] || value}</span>}
