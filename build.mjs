import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));

/**
 * `three` and its addons stay external on purpose: index.html resolves them
 * through the import map to jsDelivr, so bundling them would ship a second,
 * conflicting copy. Everything else (src/**) is inlined into one file that
 * index.html loads as `/scripts/bundle.js`.
 */
await build({
  entryPoints: [resolve(root, 'src/main.ts')],
  outfile: resolve(root, 'scripts/bundle.js'),
  bundle: true,
  format: 'esm',
  target: ['es2020'],
  sourcemap: false,
  minify: true,
  legalComments: 'none',
  external: ['three', 'three/addons/*', '@dimforge/rapier3d-compat'],
  alias: {
    '@pillowfort/web-kit/audio': resolve(root, 'src/shims/webkitAudio.ts'),
    '@pillowfort/web-kit/platform': resolve(root, 'src/shims/webkitPlatform.ts'),
  },
  logLevel: 'info',
});
