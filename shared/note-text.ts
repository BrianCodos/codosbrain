import {createElement as h} from 'react';
import {bold,italic,underline,textSegments,defaultFormat,type NoteFormat} from './note-format.ts';

export function NoteText({text,format=defaultFormat}:{text:string;format?:NoteFormat}){
  return h('div',{className:'note-text', 'data-size':format.size, style:{textAlign:format.align}},
    ...textSegments(text,format).map((part,index)=>{
      let run=h('span',null,part.text);
      if(part.style&bold)run=h('strong',null,run);
      if(part.style&italic)run=h('em',null,run);
      if(part.style&underline)run=h('u',null,run);
      return h('span',{key:index},run);
    }));
}
