// Copyright 2026 Cognite AS

import type { IgnoreUnknownIds } from '@cognite/sdk';
import type {
  CDFHttpClient,
  CursorAndAsyncIterator,
  ExternalId,
  FilterQuery,
  MetadataMap,
} from '@cognite/sdk-core';
import { IntegrationErrorsAPI } from './integrationErrorsApi';
import { IntegrationResourceAPI } from './integrationResourceApi';
import type {
  Integration,
  IntegrationChange,
  IntegrationCreate,
} from './types';

export class IntegrationsAPI extends IntegrationResourceAPI<Integration> {
  private readonly errorsApi: IntegrationErrorsAPI;

  /** @hidden */
  constructor(resourcePath: string, ...args: [CDFHttpClient, MetadataMap]) {
    super(resourcePath, ...args);
    this.errorsApi = new IntegrationErrorsAPI(
      `${resourcePath}/errors`,
      ...args
    );
  }

  /** Errors reported by integration tasks. */
  public get errors() {
    return this.errorsApi;
  }

  /**
   * [Create integrations](https://api-docs.cognite.com/20230101-beta/tag/Integrations/operation/create_integrations)
   *
   * Up to 20 integrations per request.
   *
   * ```js
   * const integrations = await client.integrations.create([
   *   {
   *     externalId: 'my-integration',
   *     extractor: { externalId: 'cognite-opcua', version: '1.2.3' },
   *   },
   * ]);
   * ```
   */
  public create = (items: IntegrationCreate[]): Promise<Integration[]> => {
    return this.createInChunks(items);
  };

  /**
   * [List integrations](https://api-docs.cognite.com/20230101-beta/tag/Integrations/operation/list_integrations)
   *
   * ```js
   * const integrations = await client.integrations
   *   .list()
   *   .autoPagingToArray({ limit: Infinity });
   * ```
   */
  public list = (query?: FilterQuery): CursorAndAsyncIterator<Integration> => {
    return this.listEndpoint(this.callListEndpointWithGet, query);
  };

  /**
   * [Retrieve integrations](https://api-docs.cognite.com/20230101-beta/tag/Integrations/operation/retrieve_integrations)
   *
   * ```js
   * const integrations = await client.integrations.retrieve([
   *   { externalId: 'my-integration' },
   * ]);
   * ```
   */
  public retrieve = (
    ids: ExternalId[],
    params?: IgnoreUnknownIds
  ): Promise<Integration[]> => {
    return this.retrieveInChunks(ids, params);
  };

  /**
   * [Update integrations](https://api-docs.cognite.com/20230101-beta/tag/Integrations/operation/update_integrations)
   *
   * Up to 20 integrations per request.
   *
   * ```js
   * const integrations = await client.integrations.update([
   *   {
   *     externalId: 'my-integration',
   *     update: { name: { set: 'My integration' }, description: { setNull: true } },
   *   },
   * ]);
   * ```
   */
  public update = (changes: IntegrationChange[]): Promise<Integration[]> => {
    return this.updateInChunks(changes);
  };

  /**
   * [Delete integrations](https://api-docs.cognite.com/20230101-beta/tag/Integrations/operation/delete_integrations)
   *
   * Task and error history can't be retrieved after deletion.
   *
   * ```js
   * await client.integrations.delete([{ externalId: 'my-integration' }], {
   *   ignoreUnknownIds: true,
   * });
   * ```
   */
  public delete = (
    ids: ExternalId[],
    params?: IgnoreUnknownIds
  ): Promise<object> => {
    return this.deleteInChunks(ids, params);
  };
}
