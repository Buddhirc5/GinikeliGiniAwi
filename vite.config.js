import { defineConfig } from 'vite';
export default defineConfig({
  server: { host:true, proxy:{ '/ws':{ target:'ws://localhost:8080', ws:true } } },
  optimizeDeps: { include:['three', '@mediapipe/tasks-vision'] },
  worker: { format:'es' },
  build: { target:'safari16', chunkSizeWarningLimit:900 },
});
