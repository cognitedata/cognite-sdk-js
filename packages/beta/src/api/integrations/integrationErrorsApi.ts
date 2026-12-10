// Copyright 2026 Cognite AS

import {
  BaseResourceAPI,
  type CursorAndAsyncIterator,
} from '@cognite/sdk-core';
import type { IntegrationErrorQuery, IntegrationErrorRead } from './types';

export class IntegrationErrorsAPI extends BaseResourceAPI<IntegrationErrorRead> {
  /**
   * [List errors](https://api-docs.cognite.com/20230101-beta/tag/Integration-Errors/operation/get_integration_errors)
   *
   * ```js
   * const errors = await client.integrations.errors.list({
   *   externalId: 'my-integration',
   *   task: 'my-task',
   * });
   * ```
   */
  public list = (
    query?: IntegrationErrorQuery
  ): CursorAndAsyncIterator<IntegrationErrorRead> => {
    return this.listEndpoint(this.callListEndpointWithGet, query);
  };
}
