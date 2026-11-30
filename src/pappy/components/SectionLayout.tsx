import type { ReactNode } from 'react';
import { WorkspaceSplit } from '../../ui.tsx';
import { PageToolbar } from '../../page-toolbar.tsx';
export function SectionLayout({title,subtitle,headerAction,children,detailPanel,fullWidth=false}:{title:string;subtitle?:string;headerAction?:ReactNode;children:ReactNode;detailPanel?:ReactNode;fullWidth?:boolean}) {
  return <section className="pappy-section" aria-label={title}>{(subtitle||headerAction)&&<PageToolbar label={title} context={subtitle}>{headerAction}</PageToolbar>}<WorkspaceSplit label={'Detalle de '+title} detail={fullWidth?undefined:detailPanel}>{children}</WorkspaceSplit></section>;
}
