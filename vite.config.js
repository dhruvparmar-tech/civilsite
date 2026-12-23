import { defineConfig } from 'vite';
import { adminPlugin } from './tools/admin-plugin.js';

export default defineConfig({
  base: './',
  plugins: [adminPlugin()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1400,
  },
});
