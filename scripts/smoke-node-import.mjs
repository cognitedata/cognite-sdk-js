#!/usr/bin/env node
import { readFileSync } from 'node:fs';
// Imports every built package in plain Node (ESM and CJS) to catch output that
// only works through a bundler. Run after `yarn build`.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, '..', 'packages');
let failed = false;

for (const pkg of ['core', 'stable', 'alpha', 'beta', 'template']) {
  const dir = resolve(root, pkg);
  const { name, version } = JSON.parse(
    readFileSync(resolve(dir, 'package.json'), 'utf8')
  );
  try {
    const esm = await import(resolve(dir, 'dist/index.js'));
    const cjs = require(resolve(dir, 'dist/index.cjs'));
    const Client = esm.CogniteClientAlpha ?? esm.CogniteClient;
    if (Client) {
      const client = new Client({
        appId: 'smoke',
        project: 'p',
        oidcTokenProvider: async () => 't',
      });
      if (
        !client.version?.startsWith(`${version}`) &&
        !String(client.version).includes(version)
      ) {
        // `version` is protected in TS but readable at runtime.
        throw new Error(
          `unexpected client version ${client.version}, expected ${version}`
        );
      }
    }
    console.log(
      `ok ${name}: ${Object.keys(esm).length} ESM / ${Object.keys(cjs).length} CJS exports`
    );
  } catch (e) {
    failed = true;
    console.error(`FAIL ${name}: ${e.message}`);
  }
}
process.exit(failed ? 1 : 0);
