// Integrated build: web2/integrated → public/v2 (served by Netlify from the existing `publish = "public"`).
// Run through scripts/build-v2.mjs, which also records the source hash and re-stamps the pages.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const backend = process.env.WB_V2_BACKEND ?? 'http://localhost:4173';   // `node tests/v2-stack.mjs` during development

export default defineConfig({
  root: here('./integrated'),
  base: '/v2/',
  publicDir: false,
  plugins: [react(), tailwind()],
  // Development: the engines and the API come from the local stack, exactly as they will in production.
  server: { port: 5175, strictPort: true, proxy: { '^/(?!v2/)[a-z0-9-]+\\.(js|json)$': backend, '/api': backend } },
  build: {
    outDir: process.env.WB_V2_OUT ?? here('../public/v2'), emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 600,
    modulePreload: { polyfill: false }, sourcemap: false, reportCompressedSize: false,
    // Never inline assets: the kanji glyph subsets load per unicode-range only when a screen shows them.
    assetsInlineLimit: 0,
    // index.html is the student interface, admin.html the teacher dashboard shell; pages.ts is the skin and link shim
    // for the reused classic page (leaderboard.html).
    rollupOptions: { input: { index: here('./integrated/index.html'), admin: here('./integrated/admin.html'), pages: here('./integrated/pages/pages.ts') } },
  },
});
