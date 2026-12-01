import type { AgentAction } from '../server/agent-store.ts';
const titles:Record<string,string>={save_document:'Guardar documento',remember:'Guardar recuerdo',create_event:'Crear evento',record_movement:'Registrar movimiento',create_subscription:'Crear suscripción',resolve_action:'Resolver confirmación'};
const operations:Record<string,string>={create:'Crear registro',edit:'Editar registro',delete:'Eliminar registro',archive:'Cancelar o archivar registro',restore:'Restaurar registro'};
export function actionTitle(action:AgentAction){return action.kind==='manage_record'?operations[String(action.input.operation)]??'Cambiar registro':titles[action.kind]??'Cambio';}
export function actionStatusLabel(action:AgentAction){
 if(action.status!=='applied')return action.status==='cancelled'?'Cancelado':'Por confirmar';
 if(action.kind==='manage_record')return ({delete:'Eliminado',archive:'Archivado',restore:'Restaurado',edit:'Actualizado',create:'Creado'} as Record<string,string>)[String(action.input.operation)]??'Aplicado';
 return action.kind==='resolve_action'?(action.input.confirm?'Confirmado':'Cancelado'):'Guardado';
}
