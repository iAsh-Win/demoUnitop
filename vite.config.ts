import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The build is one self-contained dist/index.html that opens by double-click, offline.
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  server: { port: 5173 },
  build: { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 4000 },
});
