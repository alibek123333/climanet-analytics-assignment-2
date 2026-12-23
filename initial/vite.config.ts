import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

/**
 * BASELINE (UNOPTIMIZED) VITE CONFIG:
 * No manualChunks, no route-level code splitting — everything bundled
 * into a single monolithic JavaScript entry chunk.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
});
