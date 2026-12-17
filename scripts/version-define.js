import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Vite/vitest `define` entry that inlines the package version at build time.
 * Importing package.json instead would bundle the whole file.
 * Shared by every package's vite.config.js and by core's vitest.config.ts.
 *
 * @param {string} packageDir absolute path of the package (its `import.meta.dirname`)
 */
export function versionDefine(packageDir) {
  const { version } = JSON.parse(
    readFileSync(resolve(packageDir, 'package.json'), 'utf8')
  );
  return { __PACKAGE_VERSION__: JSON.stringify(version) };
}
