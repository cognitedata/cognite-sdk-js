import * as ts from 'typescript';

/**
 * TypeScript rejects `type Json = string | Record<string, Json>` as circular,
 * because `Record` is resolved eagerly. An index signature is deferred, so
 * `type Json = string | { [key: string]: Json }` is accepted.
 *
 * This rewrites `Record<string, Self>` to an index signature, but only inside
 * a type alias that refers to itself, so all other generated output is unchanged.
 */
const recursiveRecordTransformer: ts.TransformerFactory<ts.SourceFile> = (
  context
) => {
  return (sourceFile) => {
    const rewriteFor = (aliasName: string) => {
      const visitor = (node: ts.Node): ts.Node => {
        if (
          ts.isTypeReferenceNode(node) &&
          ts.isIdentifier(node.typeName) &&
          node.typeName.text === 'Record' &&
          node.typeArguments?.length === 2 &&
          node.typeArguments[0].kind === ts.SyntaxKind.StringKeyword &&
          ts.isTypeReferenceNode(node.typeArguments[1]) &&
          ts.isIdentifier(node.typeArguments[1].typeName) &&
          node.typeArguments[1].typeName.text === aliasName
        ) {
          return ts.factory.createTypeLiteralNode([
            ts.factory.createIndexSignature(
              undefined,
              [
                ts.factory.createParameterDeclaration(
                  undefined,
                  undefined,
                  'key',
                  undefined,
                  ts.factory.createKeywordTypeNode(ts.SyntaxKind.StringKeyword)
                ),
              ],
              node.typeArguments[1]
            ),
          ]);
        }
        return ts.visitEachChild(node, visitor, context);
      };
      return visitor;
    };

    const statements = sourceFile.statements.map((statement) => {
      if (!ts.isTypeAliasDeclaration(statement)) {
        return statement;
      }
      return ts.visitEachChild(
        statement,
        rewriteFor(statement.name.text),
        context
      );
    });
    return ts.factory.updateSourceFile(sourceFile, statements);
  };
};

export default recursiveRecordTransformer;
