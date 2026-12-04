import type { Expense, Memory } from './store.ts';

export function localCommand(text: string, expenses: Expense[], memories: Memory[]): { reply: string; navigate?: string } {
  switch (text.trim().toLowerCase()) {
    case '/ayuda': return { reply: 'Puedes consultar, analizar, crear, editar y borrar datos desde esta conversación. /gastos: total registrado. Para enfocar el chat usa /finanzas, /agenda, /memoria, /suscripciones, /violeta, /informacion o /documentos, /notas, /salud, /configuracion, /notificaciones, /espacio o /conversacion, solos o seguidos de tu petición. /todo vuelve al enfoque general; el enfoque limita las búsquedas a esa sección; quítalo con /todo o Quitar enfoque. /inicio abre Mi espacio; /correo muestra el estado del procesamiento; /activarcorreo y /pausarcorreo controlan su análisis. Si una instrucción no está clara, te preguntaré antes de modificar datos.' };
    case '/gastos': return { reply: `${expenses.length} gastos registrados. Total: ${expenses.reduce((sum, expense) => sum + BigInt(expense.amountCop), 0n)} COP.`, navigate: 'Finanzas' };
    case '/memoria': return { reply: memories.length ? memories.map(memory => `${memory.text} (Procedencia: ${memory.source})`).join('\n') : 'No hay memorias registradas.', navigate: 'Memoria' };
    case '/finanzas': return { reply: 'Puedes consultar y gestionar tus finanzas desde el chat.', navigate: 'Finanzas' };
    case '/inicio': return { reply: 'Abriendo Mi espacio.', navigate: 'Mi espacio' };
    default: return { reply: 'No reconozco ese comando. Usa /ayuda o escribe tu petición en lenguaje natural.' };
  }
}
