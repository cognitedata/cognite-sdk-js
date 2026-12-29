#!/usr/bin/env node
// Compiles every client from source with standard class-field semantics, as an
// app that targets es2022 or later does, and reads every API on it. The normal
// build and tests target es2015 and can't catch this: a field that initAPIs()
// assigns must use `declare`, or the subclass resets it to undefined.
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { versionDefine } from './version-define.js';

const root = resolve(import.meta.dirname, '..');
const source = (pkg) => resolve(root, 'packages', pkg, 'src/index.ts');

// Per package: the exported client class.
const packages = {
  stable: 'CogniteClient',
  alpha: 'CogniteClientAlpha',
  beta: 'CogniteClient',
  template: 'CogniteClient',
};

function readEveryGetter(client) {
  const names = new Set();
  for (
    let proto = Object.getPrototypeOf(client);
    proto && proto !== Object.prototype;
    proto = Object.getPrototypeOf(proto)
  ) {
    for (const [name, property] of Object.entries(
      Object.getOwnPropertyDescriptors(proto)
    )) {
      if (property.get) {
        names.add(name);
      }
    }
  }
  const broken = [];
  for (const name of names) {
    try {
      if (client[name] === undefined) {
        broken.push(`${name}: undefined`);
      }
    } catch (e) {
      broken.push(`${name}: ${e.message}`);
    }
  }
  if (broken.length > 0) {
    throw new Error(`\n  ${broken.join('\n  ')}`);
  }
  return names.size;
}

// Experimental APIs throw unless they are enabled.
const experimental = {
  functions: true,
  transformations: true,
  hostedExtractors: true,
  workflows: true,
  extractionPipelines: true,
};

let failed = false;

for (const [pkg, clientName] of Object.entries(packages)) {
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'error',
    define: versionDefine(resolve(root, 'packages', pkg)),
    tsconfig: resolve(import.meta.dirname, 'tsconfig.class-fields.json'),
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    resolve: {
      alias: {
        '@cognite/sdk-core': source('core'),
        '@cognite/sdk': source('stable'),
      },
    },
  });
  try {
    const { [clientName]: Client } = await server.ssrLoadModule(source(pkg));
    const client = new Client({
      appId: 'smoke',
      project: 'p',
      oidcTokenProvider: async () => 't',
      experimental,
    });
    console.log(`ok ${pkg}: ${readEveryGetter(client)} getters`);
  } catch (e) {
    failed = true;
    console.error(`FAIL ${pkg}: ${e.message}`);
  } finally {
    await server.close();
  }
}
process.exit(failed ? 1 : 0);
