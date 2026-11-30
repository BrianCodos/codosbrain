import type { Expense, Memory } from './store.ts';

export function localCommand(text: string, expenses: Expense[], memories: Memory[]): { reply: string; navigate?: string } {
  switch (text.trim().toLowerCase()) {
    case '/ayuda': return { reply: 'Comandos disponibles. /gastos: total registrado; /memoria: recuerdos y procedencia; /finanzas: abrir formulario; /inicio: Mi espacio; /correo: estado del procesamiento; /activarcorreo y /pausarcorreo: controlar el análisis automático después de configurar Gmail y Gemini en Apps conectadas. Para añadir otros datos usa los formularios explícitos.' };
    case '/gastos': return { reply: `${expenses.length} gastos registrados. Total: ${expenses.reduce((sum, expense) => sum + BigInt(expense.amountCop), 0n)} COP.`, navigate: 'Finanzas' };
    case '/memoria': return { reply: memories.length ? memories.map(memory => `${memory.text} (Procedencia: ${memory.source})`).join('\n') : 'No hay memorias registradas.', navigate: 'Memoria' };
    case '/finanzas': return { reply: 'Abre Finanzas para registrar un gasto mediante el formulario explícito.', navigate: 'Finanzas' };
    case '/inicio': return { reply: 'Abriendo Mi espacio.', navigate: 'Mi espacio' };
    default: return { reply: 'Usa /ayuda para consultar los comandos disponibles o abre el formulario de Finanzas o Memoria para guardar datos.' };
  }
}
