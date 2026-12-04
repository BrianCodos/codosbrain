import {readChatFile} from './documents.tsx';
import {extractDebtPdf} from './debt-pdf.ts';
export async function readClinicalFile(file:File){
 const upload=await readChatFile(file);
 if(!['application/pdf','text/plain','image/png','image/jpeg','image/webp'].includes(upload.mimeType))throw new Error('Selecciona PDF, TXT, PNG, JPEG o WebP.');
 let text='',warning='';
 if(upload.mimeType==='text/plain')text=await file.text();
 if(upload.mimeType==='application/pdf'){
  try{const {getDocument,GlobalWorkerOptions}=await import('pdfjs-dist');const worker=await import('pdfjs-dist/build/pdf.worker.min.mjs?url');GlobalWorkerOptions.workerSrc=worker.default;
   text=await extractDebtPdf(getDocument({data:await file.arrayBuffer(),isEvalSupported:false}));
  }catch{warning='No se pudo extraer el texto. Puedes guardar el original y escribir una transcripción revisada.';}
 }
 if(text.length>80000)throw new Error('El texto supera 80.000 caracteres. Divide el documento antes de subirlo.');
 return {upload,text,warning};
}
