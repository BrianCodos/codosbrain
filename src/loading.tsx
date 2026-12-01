import {useEffect,type CSSProperties,type ReactNode,type RefObject} from 'react';
export function Skeleton({shape='line',className=''}:{shape?:'line'|'title'|'avatar'|'chart';className?:string}) {
 return <span aria-hidden="true" className={`ui-skeleton ${className}`} data-shape={shape}/>;
}
export function LoadingState({label='Cargando…',variant='list'}:{label?:string;variant?:'list'|'form'|'page'|'chart'}) {
 return <div className="ui-loading-state" data-variant={variant} role="status" aria-label={label}>
  <span className="ui-visually-hidden">{label}</span>
  <div aria-hidden="true" className="ui-loading-shapes">
   {variant==='chart'?<Skeleton shape="chart"/>:<><Skeleton shape="title"/>{Array.from({length:variant==='page'?6:3},(_,i)=><div className="ui-skeleton-row" key={i}>{variant!=='form'&&<Skeleton shape="avatar"/>}<div><Skeleton/><Skeleton/></div></div>)}</>}
  </div>
 </div>;
}
/** Data, skeleton and failure share a fixed chart box. Background refresh preserves data. */
export function ChartFrame({height,loading,hasContent,label,children,contentKey}:{height:number;loading:boolean;hasContent:boolean;label:string;children:ReactNode;contentKey?:string}) {
 return <div className="ui-chart-frame" style={{height} as CSSProperties} aria-busy={loading} data-refreshing={loading&&hasContent||undefined}>
  {loading&&!hasContent?<LoadingState variant="chart" label={label}/>:<div className="ui-load-reveal" key={contentKey}>{children}</div>}
  {loading&&hasContent&&<span role="status" className="ui-refresh-status">{label}</span>}
 </div>;
}
/** Opacity only: navigation never resizes content or resets focus/forms. */
export function useViewMotion(ref:RefObject<HTMLElement|null>,view:string) {
 useEffect(()=>{
  const element=ref.current;
  if(!element?.animate||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const motion=element.animate([{opacity:.7},{opacity:1}],{duration:140,easing:'ease-out'});
  void motion.finished.catch(()=>{});
  return()=>motion.cancel();
 },[view,ref]);
}
