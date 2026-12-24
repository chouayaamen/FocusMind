import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const resolvePage = (name) => fileURLToPath(new URL(name, import.meta.url));
const publicRoot = fileURLToPath(new URL('./public', import.meta.url));

// Vite's dev SPA fallback returns index.html with HTTP 200 for missing asset paths.
// Transformers.js probes local files such as tokenizer_config.json via metadata requests and
// interprets 200 HTML as "file exists". Return a real 404 for missing model/wasm/fixture files.
const noSpaFallbackForAssets = {
  name: 'phase2-no-spa-fallback-for-assets',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const pathname = decodeURIComponent((req.url || '').split('?')[0]);
      if (/^\/(models|wasm|fixtures)\//.test(pathname)) {
        const target = join(publicRoot, pathname);
        if (!existsSync(target) || !statSync(target).isFile()) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'text/plain');
          res.end('Not found');
          return;
        }
        // ORT dynamically imports its local .mjs factory (including a ?import query). Vite's
        // transform middleware refuses public-dir JS imports, so serve local WASM runtime files
        // directly with correct MIME types.
        if (pathname.startsWith('/wasm/')) {
          const type = pathname.endsWith('.wasm')
            ? 'application/wasm'
            : pathname.endsWith('.mjs') || pathname.endsWith('.js')
              ? 'text/javascript'
              : 'application/octet-stream';
          res.statusCode = 200;
          res.setHeader('Content-Type', type);
          res.setHeader('Cache-Control', 'no-cache');
          res.end(readFileSync(target));
          return;
        }
      }
      next();
    });
  },
};

const coop = process.env.FM_COOP === '1';

export default defineConfig({
  root: '.',
  publicDir: 'public',
  plugins: [noSpaFallbackForAssets],
  worker: {
    format: 'es',
  },
  server: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    headers: coop
      ? {
          'Cross-Origin-Opener-Policy': 'same-origin',
          'Cross-Origin-Embedder-Policy': 'require-corp',
        }
      : {},
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    headers: coop
      ? {
          'Cross-Origin-Opener-Policy': 'same-origin',
          'Cross-Origin-Embedder-Policy': 'require-corp',
        }
      : {},
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        index: resolvePage('index.html'),
        camera: resolvePage('camera.html'),
        face: resolvePage('face.html'),
        phone: resolvePage('phone.html'),
        bench: resolvePage('bench.html'),
      },
    },
  },
});
