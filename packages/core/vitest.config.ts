import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8')
);

export default defineConfig({
  // vitest uses this file instead of vite.config.js, so repeat the build-time define.
  define: { __PACKAGE_VERSION__: JSON.stringify(version) },
  test: {
    environment: 'happy-dom',
    setupFiles: ['./setupTests.ts'],
    coverage: {
      // Vitest 4+ only reports files that a test loads, so untested files would
      // silently drop out of the denominator. Listing the sources keeps the
      // reported coverage honest.
      include: ['src/**/*.ts'],
      exclude: ['**/__tests__/**', '**/*.spec.ts', '**/*.d.ts'],
    },
  },
});
