import { useEffect, useState } from 'react';

export function AgentSettings() {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    fetch('/AGENT.md').then(async response => { if (!response.ok) throw new Error('No se pudo leer AGENT.md'); return response.text(); })
      .then(value => { if (current) setText(value); }).catch(e => { if (current) setError(e.message); });
    return () => { current = false; };
  }, []);
  return <section><h2>Mi cerebro · AGENT.md</h2><p>Instrucciones del bot personal. Este archivo todavía no se ejecuta como instrucciones de un modelo. El análisis de correo con Gemini se configura por separado en Apps conectadas.</p>
    <p>Archivo consultable, separado de AGENTS.md de desarrollo. Edición desde el proyecto.</p>
    {error ? <p role="alert">{error}</p> : <pre className="agent-document" aria-label="Contenido de AGENT.md">{text || 'Cargando instrucciones…'}</pre>}
  </section>;
}
