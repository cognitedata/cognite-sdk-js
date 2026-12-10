# Code generation for the streams API

Stream types are generated into `types.gen.ts` from the package snapshot
(`../../.cognite-openapi-snapshot.json`), like other services. See the
[codegen README](../../../../codegen/README.md) for how to update it.

`types.ts` and `templates/types.ts` wrap the generated types under the SDK's
public names. `Stream` also replaces the epoch `createdTime` with a `Date`,
because the SDK converts it before returning.

`codegen.json` ignores `streams/{streamId}/records`, because the records types
in `../records/types.ts` are written by hand. Remove the ignore if records
moves to code generation.
