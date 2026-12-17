import { defineConfig } from 'vitest/config';
import { versionDefine } from '../../scripts/version-define.js';

export default defineConfig({
  // vitest uses this file instead of vite.config.js, so repeat the build-time define.
  define: versionDefine(import.meta.dirname),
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
