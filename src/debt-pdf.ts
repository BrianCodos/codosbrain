import type { PDFDocumentLoadingTask } from 'pdfjs-dist';
/** Same extraction path in browser and real-PDF integration tests. No execution or rendering of document actions. */
export async function extractDebtPdf(task: PDFDocumentLoadingTask) {
 let text='';
 try {
  const pdf=await task.promise;
  if(pdf.numPages>50)throw new Error('Selecciona un documento de hasta 50 páginas.');
  for(let i=1;i<=pdf.numPages;i++) {
   const page=await pdf.getPage(i);const content=await page.getTextContent();
   text+=content.items.map(item=>'str' in item?item.str+(item.hasEOL?'\n':' '):'').join('')+'\n';
   page.cleanup();if(text.length>500000)throw new Error('El documento tiene demasiado texto.');
  }
  return text;
 } catch(error) {
  if(error instanceof Error && error.name==='PasswordException')throw new Error('El PDF está protegido. Selecciona una copia sin contraseña.');
  throw error;
 } finally {await task.destroy();}
}
