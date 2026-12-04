import {useEffect,useState} from 'react';
import {AudioLines,FileImage,FileText,Files,NotebookPen} from 'lucide-react';
import type {NoteView} from '../server/notes.ts';
import {NoteText} from '../shared/note-text.ts';

const kinds={
  text:{label:'Texto',Icon:NotebookPen}, image:{label:'Imagen',Icon:FileImage},
  audio:{label:'Audio',Icon:AudioLines}, document:{label:'Documento',Icon:FileText}, mixed:{label:'Multimedia',Icon:Files},
};
export function noteKind(note:NoteView){
  const types=new Set(note.files.map(f=>f.mimeType.startsWith('image/')?'image':f.mimeType.startsWith('audio/')?'audio':'document'));
  return types.size>1?'mixed':types.values().next().value??'text';
}
export function NoteKindIcon({note}:{note:NoteView}){
  const {label,Icon}=kinds[noteKind(note)];
  return <span className="note-kind-icon" role="img" aria-label={label} title={label}><Icon size={17} aria-hidden="true"/></span>;
}
function TextAttachment({url}:{url:string}){
  const [text,setText]=useState('');
  useEffect(()=>{
    const abort=new AbortController();
    async function load(){try{const response=await fetch(url,{signal:abort.signal});if(!response.ok)throw Error();setText(await response.text());}
      catch{if(!abort.signal.aborted)setText('No se pudo leer el archivo.');}}
    void load();return ()=>abort.abort();
  },[url]);
  return <pre className="note-file-text">{text}</pre>;
}
export function NoteContent({note,detail=false}:{note:NoteView;detail?:boolean}){
  return <>
    {note.text&&<NoteText text={note.text} format={note.format}/>}
    {note.files.map(file=>{
      const url='/api/notes/'+note.id+'/files/'+file.id;
      return <div className="note-media" key={file.id}>
        {file.mimeType.startsWith('image/')&&<a href={url} target="_blank" rel="noreferrer" aria-label={'Abrir '+file.name}><img src={url} alt={file.name} loading="lazy"/></a>}
        {file.mimeType.startsWith('audio/')&&<audio controls preload="metadata" src={url} aria-label={'Escuchar '+file.name}/>}
        {detail&&file.mimeType.startsWith('text/')&&<TextAttachment url={url}/>}
        <a href={url} download={file.name}>{file.name}</a><small className="muted"> · {Math.ceil(file.size/1024)} KB</small>
      </div>;
    })}
  </>;
}
