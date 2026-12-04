import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {NoteText} from '../shared/note-text.ts';
import type {NoteView} from './notes.ts';

const css = `html{color-scheme:light dark}body{font:1rem/1.65 system-ui,sans-serif;margin:0}main{max-width:45rem;margin:auto;padding:clamp(1rem,5vw,3rem);overflow-wrap:anywhere}h1{line-height:1.2}img,audio{display:block;max-width:100%;margin:.75rem 0}figure{margin:1.5rem 0}.note-text{white-space:pre-wrap}.note-text[data-size=small]{font-size:.85rem}.note-text[data-size=large]{font-size:1.25rem}.note-text[data-size=title]{font-size:1.5rem}`;
export function publicNotePage(note:NoteView, path:string){
  return '<!doctype html>'+renderToStaticMarkup(h('html',{lang:'es'},
    h('head',null,h('meta',{charSet:'utf-8'}),h('meta',{name:'viewport',content:'width=device-width, initial-scale=1'}),
      h('title',null,note.title),h('style',null,css)),
    h('body',null,h('main',null,h('h1',null,note.title),h(NoteText,{text:note.text,format:note.format}),
      ...note.files.map(file=>{
        const url=path+'/archivos/'+encodeURIComponent(file.id);
        return h('figure',{key:file.id},file.mimeType.startsWith('image/')?h('img',{src:url,alt:file.name}):
          file.mimeType.startsWith('audio/')?h('audio',{src:url,controls:true,preload:'metadata','aria-label':file.name}):null,
          h('figcaption',null,h('a',{href:url,download:file.name},file.name)));
      })))));
}
