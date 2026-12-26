import { defineConfig } from 'vite';
import { adminPlugin } from './tools/admin-plugin.js';
import { pagesPlugin } from './tools/pages-plugin.js';
import { seoPlugin } from './tools/seo-plugin.js';

export default defineConfig({
  base: './',
  plugins: [adminPlugin(), seoPlugin(), pagesPlugin()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1400,
  },
});
