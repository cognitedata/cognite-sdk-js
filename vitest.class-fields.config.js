import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import { versionDefine } from './scripts/version-define.js';

// Runs the unit tests with standard class-field semantics, which is how a
// project that targets es2022 or later compiles the SDK from source. The normal
// test run targets es2015 and always uses the legacy semantics, so it passes
// even when a field that is assigned by a base constructor lacks `declare`.
const root = import.meta.dirname;
const source = (pkg) => resolve(root, 'packages', pkg, 'src/index.ts');

const shared = {
  tsconfig: resolve(root, 'scripts/tsconfig.class-fields.json'),
  resolve: {
    // Test the sources of the other packages too, not their built output.
    alias: {
      '@cognite/sdk-core': source('core'),
      '@cognite/sdk': source('stable'),
    },
  },
};

const testOptions = {
  // The cache does not notice changes in the tsconfig above.
  fsModuleCache: false,
  env: {
    COGNITE_PROJECT: 'unit-test',
    COGNITE_BASE_URL: 'https://example.cognitedata.com',
    COGNITE_CREDENTIALS: 'unit-test',
  },
};

const project = (pkg, config) => ({
  ...shared,
  extends: `./packages/${pkg}/${config}`,
  root: `./packages/${pkg}`,
  test: { ...testOptions, name: `${pkg} (class fields)` },
});

export default defineConfig({
  test: {
    projects: [
      {
        ...shared,
        define: versionDefine(resolve(root, 'packages/stable')),
        test: {
          ...testOptions,
          name: 'clients (class fields)',
          include: ['scripts/*.unit.spec.ts'],
        },
      },
      project('core', 'vitest.config.ts'),
      project('stable', 'vite.config.js'),
      project('alpha', 'vite.config.js'),
      project('beta', 'vite.config.js'),
    ],
  },
});
