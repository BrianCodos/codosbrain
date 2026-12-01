export const fileMimeTypes:Record<string,string>={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',txt:'text/plain',md:'text/markdown',csv:'text/csv',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg',m4a:'audio/mp4',webm:'audio/webm',flac:'audio/flac'};
export const attachmentAccept=Object.keys(fileMimeTypes).map(extension=>'.'+extension).join(',');
export const mimeForName=(name:string)=>fileMimeTypes[name.split('.').at(-1)?.toLowerCase()??''];
