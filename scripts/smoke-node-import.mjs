#!/usr/bin/env node
// Imports every built package in plain Node (ESM and CJS) to catch output that
// only works through a bundler, builds a client from each build and checks that
// it reports the exact version from package.json. Run after `yarn build`.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, '..', 'packages');

// Per package: the exported client class and the suffix of its version string.
const packages = {
  core: { client: 'BaseCogniteClient', suffix: '-core' },
  stable: { client: 'CogniteClient', suffix: '' },
  alpha: { client: 'CogniteClientAlpha', suffix: '-alpha' },
  beta: { client: 'CogniteClient', suffix: '-beta' },
  template: { client: 'CogniteClient', suffix: '-derived' },
};

let failed = false;

for (const [pkg, { client, suffix }] of Object.entries(packages)) {
  const dir = resolve(root, pkg);
  const { name, version } = JSON.parse(
    readFileSync(resolve(dir, 'package.json'), 'utf8')
  );
  const expected = `${version}${suffix}`;
  try {
    const builds = {
      ESM: await import(pathToFileURL(resolve(dir, 'dist/index.js')).href),
      CJS: require(resolve(dir, 'dist/index.cjs')),
    };
    for (const [format, exports] of Object.entries(builds)) {
      const Client = exports[client];
      if (!Client) {
        throw new Error(`${format}: export ${client} is missing`);
      }
      const instance = new Client({
        appId: 'smoke',
        project: 'p',
        oidcTokenProvider: async () => 't',
      });
      // `version` is protected in TypeScript but readable at runtime.
      if (instance.version !== expected) {
        throw new Error(
          `${format}: client version ${instance.version}, expected ${expected}`
        );
      }
    }
    console.log(`ok ${name}@${expected}: ESM and CJS`);
  } catch (e) {
    failed = true;
    console.error(`FAIL ${name}: ${e.message}`);
  }
}
process.exit(failed ? 1 : 0);
