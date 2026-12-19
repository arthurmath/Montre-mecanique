import { defineConfig } from 'vite';

export default defineConfig({
  // Three.js pèse à lui seul plus que le seuil d'alerte par défaut (500 ko)
  build: { chunkSizeWarningLimit: 900 },
});
