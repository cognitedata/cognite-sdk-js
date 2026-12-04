import { defineConfig } from 'vitest/config';

export default defineConfig({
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
