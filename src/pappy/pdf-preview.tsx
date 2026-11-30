import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask } from 'pdfjs-dist';
import { Button } from '../ui.tsx';

/** Decode and rasterize only in this browser; PDF data never becomes a remote URL. */
export function PdfPreview({url,title}:{url:string;title:string}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const [pdf,setPdf]=useState<PDFDocumentProxy|null>(null),[page,setPage]=useState(1),[error,setError]=useState(''),[busy,setBusy]=useState(true);
  useEffect(()=>{
    let active=true,task:PDFDocumentLoadingTask|undefined;
    setPdf(null);setPage(1);setError('');setBusy(true);
    void (async()=>{
      try {
        const lib=await import('pdfjs-dist');
        const worker=await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        lib.GlobalWorkerOptions.workerSrc=worker.default;
        if(!active)return;
        const data=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0));
        task=lib.getDocument({data,isEvalSupported:false,useSystemFonts:true,disableAutoFetch:true,disableStream:true});
        const document=await task.promise;
        if(active)setPdf(document);else await document.destroy();
      } catch {if(active){setError('No se puede previsualizar este PDF. Puedes descargarlo para abrirlo en tu equipo.');setBusy(false);}}
    })();
    return ()=>{active=false;void task?.destroy();};
  },[url]);
  useEffect(()=>{
    if(!pdf)return;let active=true,render:RenderTask|undefined;setBusy(true);
    void (async()=>{
      try {const content=await pdf.getPage(page);if(!active||!canvas.current)return;const viewport=content.getViewport({scale:1.4});canvas.current.width=viewport.width;canvas.current.height=viewport.height;
        render=content.render({canvasContext:canvas.current.getContext('2d')!,viewport});await render.promise;if(active)setBusy(false);
      } catch {if(active){setError('No se pudo mostrar esta página. Descarga el documento para revisarlo.');setBusy(false);}}
    })();
    return ()=>{active=false;render?.cancel();};
  },[pdf,page]);
  return <div className="pappy-pdf-preview">
    {pdf&&<nav aria-label="Páginas del PDF"><Button variant="secondary" disabled={page<=1||busy} onClick={()=>setPage(p=>p-1)}>Anterior</Button><span>Página {page} de {pdf.numPages}</span><Button variant="secondary" disabled={page>=pdf.numPages||busy} onClick={()=>setPage(p=>p+1)}>Siguiente</Button></nav>}
    {busy&&<p role="status">Cargando documento…</p>}{error&&<p role="alert">{error}</p>}
    <canvas ref={canvas} role="img" aria-label={`${title}, página ${page}`} hidden={!!error}/>
  </div>;
}
