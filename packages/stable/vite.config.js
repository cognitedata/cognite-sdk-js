import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

const externals = ['@cognite/sdk-core', 'geojson', 'lodash'];

const { version } = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8')
);

export default defineConfig({
  // Inline only the version string; importing package.json would embed all of it.
  define: { __PACKAGE_VERSION__: JSON.stringify(version) },
  test: {
    // vitest's defaults (5s/10s) are too tight for the integration tests, which
    // wait on eventually consistent CDF endpoints. `vi.setConfig` cannot supply
    // these: it does not apply to a test that has already started, so calls from
    // `beforeAll` or from inside a test body are silently ignored. They are set
    // here, per package, because lerna runs vitest from each package directory.
    testTimeout: 25_000,
    hookTimeout: 30_000,
    coverage: {
      // Vitest 4+ only reports files that a test loads, so untested files would
      // silently drop out of the denominator. Listing the sources keeps the
      // reported coverage honest.
      include: ['src/**/*.ts'],
      exclude: ['**/__tests__/**', '**/*.spec.ts', '**/*.d.ts'],
    },
  },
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
