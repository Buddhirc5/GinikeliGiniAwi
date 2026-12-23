import { defineConfig } from 'vite';
export default defineConfig({
  server: { host:true, proxy:{ '/ws':{ target:'ws://localhost:8080', ws:true } } },
  worker: { format:'es' },
  build: { target:'safari16', chunkSizeWarningLimit:900 },
});
