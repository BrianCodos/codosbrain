import {useEffect,useRef,useState} from 'react';
const limit=()=>Math.max(320,Math.min(900,(typeof window==='undefined'?1280:window.innerWidth)-40));
const clamp=(width:number)=>Math.min(limit(),Math.max(320,width));
export function useChatWidth(){
 const [width,setWidth]=useState(()=>{try{const saved=window.localStorage.getItem('codosbrain.chat-width');return saved&&Number.isFinite(Number(saved))?clamp(Number(saved)):390;}catch{return 390;}});
 useEffect(()=>{const fit=()=>setWidth(v=>clamp(v));window.addEventListener('resize',fit);return()=>window.removeEventListener('resize',fit);},[]);
 useEffect(()=>{try{window.localStorage.setItem('codosbrain.chat-width',String(width));}catch{}},[width]);
 return {width,max:limit(),set:(value:number)=>setWidth(clamp(value))};
}
export function ChatResizeHandle({resize}:{resize:ReturnType<typeof useChatWidth>}){
 const drag=useRef<{x:number;width:number;pointer:number}|null>(null);
 return <div className="chat-resize-handle" role="separator" tabIndex={0} aria-label="Ajustar ancho de conversación" aria-orientation="vertical" aria-valuemin={320} aria-valuemax={resize.max} aria-valuenow={Math.round(resize.width)}
  onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.focus();drag.current={x:e.clientX,width:resize.width,pointer:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId);}}
  onPointerMove={e=>{const d=drag.current;if(d&&d.pointer===e.pointerId)resize.set(d.width+d.x-e.clientX);}}
  onPointerUp={e=>{drag.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}}
  onPointerCancel={()=>drag.current=null} onLostPointerCapture={()=>drag.current=null}
  onKeyDown={e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();resize.set(e.key==='Home'?320:e.key==='End'?resize.max:resize.width+(e.key==='ArrowLeft'?32:-32));}}}/>
}
