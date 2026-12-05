import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Only the ephemeral preview hostname (if any) is supplied at runtime; nothing
// host-specific is committed. Vite keeps its safe loopback-only default otherwise.
const previewHosts = (process.env.VELTRIX_PREVIEW_HOSTS ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3001,
    strictPort: true,
    ...(previewHosts.length > 0 ? { allowedHosts: previewHosts } : {}),
  },
  preview: {
    host: '0.0.0.0',
    port: 3001,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
  },
});
