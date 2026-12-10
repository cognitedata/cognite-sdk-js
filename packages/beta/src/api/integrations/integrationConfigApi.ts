// Copyright 2026 Cognite AS

import {
  BaseResourceAPI,
  type CogniteExternalId,
  type ItemsWrapper,
} from '@cognite/sdk-core';
import type {
  IntegrationConfigCreate,
  IntegrationConfigRevision,
  IntegrationConfigRevisionListQuery,
  IntegrationConfigRevisionMetadata,
} from './types';

export class IntegrationConfigAPI extends BaseResourceAPI<IntegrationConfigRevision> {
  /**
   * [Create config revision](https://api-docs.cognite.com/20230101-beta/tag/Integration-Configuration/operation/new_integration_config)
   *
   * Revisions are immutable; every call creates a new one.
   *
   * ```js
   * const revision = await client.integrations.config.create({
   *   externalId: 'my-integration',
   *   config: 'logger:\n  console:\n    level: info',
   * });
   * ```
   */
  public create = async (
    item: IntegrationConfigCreate
  ): Promise<IntegrationConfigRevision> => {
    const response = await this.post<IntegrationConfigRevision>(this.url(), {
      data: item,
    });
    return this.addToMapAndReturn(response.data, response);
  };

  /**
   * [Fetch config revision](https://api-docs.cognite.com/20230101-beta/tag/Integration-Configuration/operation/get_integration_config)
   *
   * Without `revision`, the latest revision is returned.
   *
   * ```js
   * const revision = await client.integrations.config.retrieve(
   *   'my-integration',
   *   3
   * );
   * ```
   */
  public retrieve = async (
    externalId: CogniteExternalId,
    revision?: number
  ): Promise<IntegrationConfigRevision> => {
    const response = await this.get<IntegrationConfigRevision>(this.url(), {
      params: { externalId, revision },
    });
    return this.addToMapAndReturn(response.data, response);
  };

  /**
   * [List config revisions](https://api-docs.cognite.com/20230101-beta/tag/Integration-Configuration/operation/list_integration_configs)
   *
   * Ordered by revision number, newest first. The response has no cursor, so
   * this returns one page of up to `limit` (at most 100) revisions.
   *
   * ```js
   * const revisions = await client.integrations.config.listRevisions({
   *   externalId: 'my-integration',
   * });
   * ```
   */
  public listRevisions = async (
    query?: IntegrationConfigRevisionListQuery
  ): Promise<IntegrationConfigRevisionMetadata[]> => {
    const response = await this.get<
      ItemsWrapper<IntegrationConfigRevisionMetadata[]>
    >(this.url('revisions'), { params: query });
    return this.addToMapAndReturn(response.data.items, response);
  };
}
