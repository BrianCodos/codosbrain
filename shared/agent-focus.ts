export const agentFocuses=['todo','finanzas','agenda','memoria','violeta','suscripciones','informacion','documentos','notas','salud','configuracion','notificaciones','espacio','conversacion'] as const;
export type AgentFocus=typeof agentFocuses[number];
export const focusScopes:Record<AgentFocus,readonly string[]|undefined>={
 todo:undefined,espacio:['events','notifications'],finanzas:['accounts','cards','movements','budgets','categories','groups','debts','payments','investments'],agenda:['events','calendar','calendarCategories'],memoria:['memories','chat_memories'],violeta:['violeta'],suscripciones:['subscriptions'],informacion:['information'],documentos:['documents'],notas:['notes'],salud:['events','violeta'],configuracion:['personality'],notificaciones:['notifications'],conversacion:['chat','chat_memories'],
};
export const reservedCommands=[...agentFocuses,'hijos','calendario','inicio','ayuda','gastos','nota','correo','activarcorreo','pausarcorreo'];
export function parseFocusCommand(text:string,aliases:Record<string,AgentFocus>={}):{focus:AgentFocus;query:string}|undefined {
 const match=/^\/([^\s]+)(?:\s+([\s\S]*))?$/.exec(text.trim());if(!match)return;
 const command=match[1].normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const focus=command==='hijos'?'violeta':command==='calendario'?'agenda':Object.hasOwn(aliases,command)?aliases[command]:command;
 if(agentFocuses.includes(focus as AgentFocus))return {focus:focus as AgentFocus,query:match[2]?.trim()??''};
}
