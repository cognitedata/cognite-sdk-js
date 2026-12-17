// Copyright 2020 Cognite AS
import { CogniteClient as CogniteClientStable } from '@cognite/sdk';

// Replaced at build time by the `define` option in vite.config.js.
declare const __PACKAGE_VERSION__: string;
const version = __PACKAGE_VERSION__;

export default class CogniteClient extends CogniteClientStable {
  protected get version() {
    return `${version}-derived`;
  }
}
