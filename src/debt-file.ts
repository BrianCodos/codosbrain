import { extractDebtPdf } from './debt-pdf.ts';
import { parseDebtText } from './debt-import.ts';
export async function readDebtFile(file: File) {
 if(file.size>10*1024*1024)throw new Error('El archivo supera 10 MB.');
 if(!/\.(pdf|txt)$/i.test(file.name))throw new Error('Selecciona un PDF con texto o un archivo TXT.');
 const bytes=await file.arrayBuffer();
 const sourceHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
 let text='';
 if(/\.pdf$/i.test(file.name)) {
  const {getDocument,GlobalWorkerOptions}=await import('pdfjs-dist');
  const worker=await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  GlobalWorkerOptions.workerSrc=worker.default;
  const task=getDocument({data:new Uint8Array(bytes),isEvalSupported:false,useSystemFonts:true});
  text=await extractDebtPdf(task);
 } else text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 if(text.length>500000)throw new Error('El documento tiene demasiado texto.');
 if(!text.trim())throw new Error('No se encontró texto seleccionable. Para un escaneo, ingresa los datos manualmente.');
 return {draft:parseDebtText(text),text,sourceFile:file.name,sourceHash};
}
