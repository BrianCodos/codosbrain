export const agentFocuses=['todo','finanzas','agenda','memoria','violeta','suscripciones','informacion','documentos','notas'] as const;
export type AgentFocus=typeof agentFocuses[number];
export function parseFocusCommand(text:string):{focus:AgentFocus;query:string}|undefined {
 const match=/^\/([^\s]+)(?:\s+([\s\S]*))?$/.exec(text.trim());
 if(!match)return;
 const command=match[1].normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const focus=command==='calendario'?'agenda':command;
 if(agentFocuses.includes(focus as AgentFocus))return {focus:focus as AgentFocus,query:match[2]?.trim()??''};
}
