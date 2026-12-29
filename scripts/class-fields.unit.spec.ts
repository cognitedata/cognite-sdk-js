import { describe, expect, test } from 'vitest';
import { CogniteClientAlpha } from '../packages/alpha/src';
import { CogniteClient as CogniteClientBeta } from '../packages/beta/src';
import { CogniteClient } from '../packages/stable/src';
import { CogniteClient as CogniteClientTemplate } from '../packages/template/src';

// Run with `yarn test:class-fields`, see vitest.class-fields.config.js.

class Probe {
  field?: string;
}

test('the tests are compiled with standard class-field semantics', () => {
  // Legacy semantics remove a field that has no initializer.
  expect('field' in new Probe()).toBe(true);
});

function getterNames(client: object): string[] {
  const names = new Set<string>();
  let proto = Object.getPrototypeOf(client);
  while (proto !== Object.prototype) {
    const properties = Object.getOwnPropertyDescriptors(proto);
    for (const [name, { get }] of Object.entries(properties)) {
      if (get) {
        names.add(name);
      }
    }
    proto = Object.getPrototypeOf(proto);
  }
  return [...names];
}

const options = {
  appId: 'class-fields',
  project: 'p',
  oidcTokenProvider: async () => 't',
  // These APIs throw unless they are enabled.
  experimental: {
    functions: true,
    transformations: true,
    hostedExtractors: true,
    workflows: true,
    extractionPipelines: true,
  },
};

describe.each([
  { name: 'stable', client: new CogniteClient(options) },
  { name: 'alpha', client: new CogniteClientAlpha(options) },
  { name: 'beta', client: new CogniteClientBeta(options) },
  { name: 'template', client: new CogniteClientTemplate(options) },
])('$name client', ({ client }) => {
  test.each(getterNames(client))('client.%s is available', (name) => {
    expect(
      () => Reflect.get(client, name),
      `Is the field behind client.${name} missing "declare"?`
    ).not.toThrow();
  });
});
