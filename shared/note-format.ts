export const noteSizes = { small: 'Pequeño', normal: 'Normal', large: 'Grande', title: 'Título' };
export const noteAlignments = { left: 'Izquierda', center: 'Centrado', right: 'Derecha', justify: 'Justificado' };
export const bold = 1, italic = 2, underline = 4;
export type Mark = [start:number, end:number, style:number];
export interface NoteFormat { size:keyof typeof noteSizes; align:keyof typeof noteAlignments; marks:Mark[] }
export const defaultFormat:NoteFormat = {size:'normal',align:'left',marks:[]};

export function isNoteFormat(value:unknown, length:number):value is NoteFormat {
  if (!value || typeof value !== 'object') return false;
  const {size,align,marks} = value as NoteFormat;
  if (!Object.hasOwn(noteSizes,size) || !Object.hasOwn(noteAlignments,align) || !Array.isArray(marks) || marks.length > length) return false;
  let last = 0;
  return marks.every(mark => {
    if (!Array.isArray(mark) || mark.length !== 3) return false;
    const [start,end,style] = mark;
    if (![start,end,style].every(Number.isInteger) || start < last || end <= start || end > length || style < 1 || style > 7) return false;
    last = end;
    return true;
  });
}

export function textSegments(text:string, format?:NoteFormat) {
  const segments:{text:string;style:number}[]=[];
  let offset=0;
  for (const [start,end,style] of format?.marks ?? []) {
    if(start>offset) segments.push({text:text.slice(offset,start),style:0});
    segments.push({text:text.slice(start,end),style});
    offset=end;
  }
  if(offset<text.length) segments.push({text:text.slice(offset),style:0});
  return segments;
}
