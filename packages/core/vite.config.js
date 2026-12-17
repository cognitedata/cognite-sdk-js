import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

const externals = ['cross-fetch', 'lodash'];

const { version } = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8')
);

export default defineConfig({
  // Inline only the version string; importing package.json would embed all of it.
  define: { __PACKAGE_VERSION__: JSON.stringify(version) },
  plugins: [
    dts({
      exclude: ['**/__tests__/**/*', '**/*.spec.ts'],
      entryRoot: '.',
      aliasesExclude: externals,
      insertTypesEntry: true,
    }),
  ],
  build: {
    sourcemap: true,
    target: 'es6',
    lib: {
      formats: ['es', 'cjs'],
      // Could also be a dictionary or array of multiple entry points
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      name: 'index',
      // the proper extensions will be added
      fileName: 'index',
    },
    rollupOptions: {
      // make sure to externalize deps that shouldn't be bundled
      // into your library
      external: externals,
    },
  },
});
