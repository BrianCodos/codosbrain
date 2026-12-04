import {SelectControl} from './form-controls.tsx';
import {useLayoutEffect,useRef,useState} from 'react';
import {Bold,Italic,Underline} from 'lucide-react';
import {Button} from './ui.tsx';
import {bold,italic,underline,noteSizes,noteAlignments,textSegments,type NoteFormat,type Mark} from '../shared/note-format.ts';

function readEditor(root:HTMLElement){
  let text='';
  const marks:Mark[]=[];
  function append(value:string,style:number){
    if(!value)return;
    const start=text.length;
    text+=value;
    if(!style)return;
    const last=marks.at(-1);
    if(last && last[1]===start && last[2]===style) last[1]=text.length;
    else marks.push([start,text.length,style]);
  }
  function walk(node:Node,style:number){
    if(node.nodeType===3){append(node.textContent??'',style);return;}
    if(!(node instanceof HTMLElement))return;
    if(node.tagName==='BR'){append('\n',0);return;}
    if(node.matches('b,strong') || node.style.fontWeight==='bold')style|=bold;
    if(node.style.fontWeight==='normal')style&=~bold;
    if(node.matches('i,em') || node.style.fontStyle==='italic')style|=italic;
    if(node.style.fontStyle==='normal')style&=~italic;
    if(node.tagName==='U' || node.style.textDecoration.includes('underline'))style|=underline;
    // Browsers leave a lone BR as the caret placeholder of an empty line.
    if(node.childNodes.length===1 && node.firstChild?.nodeName==='BR')return;
    let previousBlock=false;
    for(const [index,child] of Array.from(node.childNodes).entries()){
      const block=child.nodeName==='DIV'||child.nodeName==='P';
      if(index && (block || previousBlock))append('\n',0);
      walk(child,style);
      previousBlock=block;
    }
  }
  walk(root,0);
  return {text,marks};
}

export function NoteEditor({text,format,disabled,onChange}:{text:string;format:NoteFormat;disabled:boolean;onChange:(text:string,format:NoteFormat)=>void}){
  const input=useRef<HTMLDivElement>(null);
  const [initial]=useState(()=>textSegments(text,format));
  useLayoutEffect(()=>{
    const root=input.current;
    if(!root)return;
    root.replaceChildren(...initial.map(run=>{
      let node:Node=document.createTextNode(run.text);
      for(const [bit,tag] of [[bold,'strong'],[italic,'em'],[underline,'u']] as const){
        if(run.style & bit){const outer=document.createElement(tag);outer.append(node);node=outer;}
      }
      return node;
    }));
  },[initial]);
  function sync(){if(input.current){const value=readEditor(input.current);onChange(value.text,{...format,marks:value.marks});}}
  return <div className="note-editor-field">
    <span id="note-text-label">Texto</span>
    <div className="note-format-bar" role="group" aria-label="Formato del texto">
      {([{command:'bold',label:'Negrita',Icon:Bold},{command:'italic',label:'Cursiva',Icon:Italic},{command:'underline',label:'Subrayado',Icon:Underline}]).map(({command,label,Icon})=>
        <Button key={command} type="button" size="sm" variant="ghost" iconOnly icon={<Icon size={16}/>} title={label} aria-label={label} disabled={disabled}
          onMouseDown={e=>e.preventDefault()} onClick={()=>{input.current?.focus();document.execCommand(command);sync();}}/>)}
      <SelectControl aria-label="Tamaño del texto" disabled={disabled} value={format.size} onChange={e=>onChange(text,{...format,size:e.target.value as NoteFormat['size']})}>
        {Object.entries(noteSizes).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </SelectControl>
      <SelectControl aria-label="Alineación" disabled={disabled} value={format.align} onChange={e=>onChange(text,{...format,align:e.target.value as NoteFormat['align']})}>
        {Object.entries(noteAlignments).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </SelectControl>
    </div>
    <div ref={input} className="note-editable" data-size={format.size} style={{textAlign:format.align}} role="textbox" aria-labelledby="note-text-label"
      aria-multiline="true" contentEditable={!disabled} suppressContentEditableWarning onInput={sync}
      onDrop={e=>e.preventDefault()} onPaste={e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));}}/>
  </div>;
}
