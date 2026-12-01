import { emitKeypressEvents } from 'node:readline';
import { hashPassword } from '../server/access.ts';

// Interactive only: keep raw passwords out of command-line arguments and shell history.
async function hidden(question) {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) throw new Error('Ejecuta este comando en una terminal interactiva.');
  process.stdout.write(question);
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  return new Promise((resolve, reject) => {
    let value = '';
    const done = () => {process.stdin.off('keypress', onKey);process.stdin.setRawMode(false);process.stdin.pause();process.stdout.write('\n');};
    const onKey = (text, key) => {
      if (key?.ctrl && key.name === 'c') {done();reject(new Error('Cancelado.'));return;}
      if (key?.name === 'return') {done();resolve(value);return;}
      if (key?.name === 'backspace') {value=Array.from(value).slice(0,-1).join('');return;}
      if (text && !key?.ctrl && !key?.meta && !/[\x00-\x1f\x7f]/.test(text) && value.length+text.length<=256) value+=text;
    };
    process.stdin.on('keypress',onKey);
  });
}
try {
  const password = await hidden('Contraseña (14–256 caracteres, entrada oculta): ');
  if (password !== await hidden('Repetir contraseña: ')) throw new Error('Las contraseñas no coinciden.');
  const hash = await hashPassword(password);
  console.log('Guarda este valor en el secreto CODOS_PASSWORD_HASH del servidor. No lo añadas a Git:\n' + hash);
} catch (error) {console.error(error.message);process.exitCode=1;}
