import {useState,type ClipboardEvent,type DragEvent} from 'react';

/** Share selection, paste and drop with the same upload validation and persistence. */
export function useChatTransfer(onFiles:((files:File[])=>void)|undefined,busy:boolean){
 const [dragging,setDragging]=useState(false);
 return {dragging,handlers:{
  onPaste(event:ClipboardEvent){
   const files=Array.from(event.clipboardData.files).filter(file=>file.type.startsWith('image/'));
   if(!files.length)for(const item of Array.from(event.clipboardData.items??[])){const file=item.kind==='file'?item.getAsFile():null;if(file?.type.startsWith('image/'))files.push(file);}
   if(!files.length||!onFiles)return;
   event.preventDefault();event.stopPropagation();if(!busy)onFiles(files);
  },
  onDragOver(event:DragEvent){if(!Array.from(event.dataTransfer.types).includes('Files'))return;event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect=busy?'none':'copy';setDragging(!busy);},
  onDragLeave(event:DragEvent){if(!event.currentTarget.contains(event.relatedTarget as Node|null))setDragging(false);},
  onDrop(event:DragEvent){const files=Array.from(event.dataTransfer.files);if(!files.length)return;event.preventDefault();event.stopPropagation();setDragging(false);if(!busy&&onFiles)onFiles(files);},
 }};
}
