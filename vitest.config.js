import { defineConfig } from 'vitest/config';

// Each package declares its own test settings (including timeouts) in its
// vite.config.js / vitest.config.ts. Root-level `test` options are not inherited
// by projects that are declared by glob, so none are set here.
export default defineConfig({
  test: {
    projects: ['packages/*'],
  },
});
