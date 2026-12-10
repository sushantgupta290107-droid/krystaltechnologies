import { defineConfig } from 'vite';

export default defineConfig({
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: {
    target: 'es2020',
    // hashed bundles go to /build so they can be cached for good; /assets holds the fixed files
    assetsDir: 'build',
    chunkSizeWarningLimit: 900,
  },
});
