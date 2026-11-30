import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Surface, Button } from './ui.tsx';
export function DashboardPanel({title,icon:Icon,action,onOpen,children,className=''}:{title:string;icon:LucideIcon;action:string;onOpen:()=>void;children:ReactNode;className?:string}) {
 return <Surface className={`dashboard-panel ${className}`} aria-label={title}><header className="dashboard-panel-heading"><h2><Icon aria-hidden="true"/>{title}</h2><Button variant="ghost" size="sm" onClick={onOpen} aria-label={action} title={action} iconOnly icon={<ArrowUpRight/>}/></header>{children}</Surface>;
}
