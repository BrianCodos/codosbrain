import {useLayoutEffect,useRef,useState} from 'react';

/** A visited-view stack: returning never adds the view being left again. */
export function useNavigationHistory<T>(key:string,route:T,restore:(route:T)=>void){
 const current=useRef({key,route}),stack=useRef<{key:string;route:T}[]>([]),returning=useRef<string|null>(null);
 const [depth,setDepth]=useState(0);
 useLayoutEffect(()=>{
  if(key===current.current.key)return;
  if(returning.current===key)returning.current=null;
  else {stack.current.push(current.current);if(stack.current.length>100)stack.current.shift();}
  current.current={key,route};setDepth(stack.current.length);
 },[key,route]);
 return {canBack:depth>0,back(){const previous=stack.current.pop();if(!previous)return;returning.current=previous.key;setDepth(stack.current.length);restore(previous.route);}};
}
