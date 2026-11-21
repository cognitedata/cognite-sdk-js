// Copyright 2020 Cognite AS
import { CogniteClient as CogniteClientStable } from '@cognite/sdk';
import packageJson from '../package.json' with { type: 'json' };

const { version } = packageJson;

export default class CogniteClient extends CogniteClientStable {
  protected get version() {
    return `${version}-derived`;
  }
}
