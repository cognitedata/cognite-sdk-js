import * as ts from 'typescript';
import { describe, expect, test } from 'vitest';

import recursiveRecordTransformer from '../ast_transformer/recursive_record';

const printer = ts.createPrinter({ removeComments: true });

const run = (code: string): string => {
  const sourceFile = ts.createSourceFile(
    'generated.ts',
    code,
    ts.ScriptTarget.Latest,
    true
  );
  const result = ts.transform(sourceFile, [recursiveRecordTransformer]);
  return printer.printFile(result.transformed[0]);
};

describe('recursive record transformer', () => {
  test('rewrites Record<string, Self> inside a self-referencing alias', () => {
    const output = run(
      'export type Json = string | Json[] | Record<string, Json>;'
    );

    expect(output.replace(/\s+/g, ' ')).toContain('{ [key: string]: Json; }');
    expect(output).not.toContain('Record<');
  });

  test('leaves other Record usages untouched', () => {
    const code = `export type A = Record<string, string>;
export interface B { x: Record<string, B>; }
`;

    expect(run(code)).toContain('Record<string, string>');
    expect(run(code)).toContain('Record<string, B>');
  });
});
