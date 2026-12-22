import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

const src = (p) => fileURLToPath(new URL(`./src/${p}`, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: '@shared', replacement: fileURLToPath(new URL('../shared', import.meta.url)) },
      // shadcn/ui paths (checked first — the vendored 3D scene never imports these).
      { find: /^@\/components\/ui\//, replacement: src('components/ui/') },
      { find: /^@\/lib\/utils$/, replacement: src('lib/utils.ts') },
      // The vendored warehouse-journey-3d scene imports its own modules as "@/…".
      { find: /^@\//, replacement: src('vendor/warehouse-journey-3d/') },
    ],
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
});
