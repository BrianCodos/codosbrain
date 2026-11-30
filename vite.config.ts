import { defineConfig } from 'vite';
// El servidor HTTP es Express. No ejecutar Vite como servidor público independiente.
export default defineConfig({ build: { outDir: 'dist', emptyOutDir: false }, server: { host: '127.0.0.1', strictPort: true } });
