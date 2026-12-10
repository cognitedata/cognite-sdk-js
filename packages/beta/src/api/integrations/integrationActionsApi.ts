// Copyright 2026 Cognite AS

import type {
  CogniteExternalId,
  CursorAndAsyncIterator,
  ExternalId,
} from '@cognite/sdk-core';
import { IntegrationResourceAPI } from './integrationResourceApi';
import type {
  IntegrationAction,
  IntegrationActionCreate,
  IntegrationActionListQuery,
  IntegrationActionRetrieveParams,
} from './types';

export class IntegrationActionsAPI extends IntegrationResourceAPI<IntegrationAction> {
  /**
   * [Create actions](https://api-docs.cognite.com/20230101-beta/tag/Integration-Actions/operation/create_actions)
   *
   * Up to 20 actions per request. The extractor runs them the next time it
   * checks in.
   *
   * ```js
   * const actions = await client.integrations.actions.create('my-integration', [
   *   { externalId: 'restart-1', actionName: 'start_my_task' },
   * ]);
   * ```
   */
  public create = (
    integrationExternalId: CogniteExternalId,
    items: IntegrationActionCreate[]
  ): Promise<IntegrationAction[]> => {
    return this.createInChunks(items, { externalId: integrationExternalId });
  };

  /**
   * [List actions](https://api-docs.cognite.com/20230101-beta/tag/Integration-Actions/operation/list_actions)
   *
   * ```js
   * const actions = await client.integrations.actions.list({
   *   externalId: 'my-integration',
   *   includeCompleted: false,
   * });
   * ```
   */
  public list = (
    query?: IntegrationActionListQuery
  ): CursorAndAsyncIterator<IntegrationAction> => {
    return this.listEndpoint(this.callListEndpointWithGet, query);
  };

  /**
   * [Retrieve actions](https://api-docs.cognite.com/20230101-beta/tag/Integration-Actions/operation/retrieve_actions)
   *
   * ```js
   * const actions = await client.integrations.actions.retrieve([
   *   { externalId: 'restart-1' },
   * ]);
   * ```
   */
  public retrieve = (
    ids: ExternalId[],
    params?: IntegrationActionRetrieveParams
  ): Promise<IntegrationAction[]> => {
    return this.retrieveInChunks(ids, params);
  };

  /**
   * [Cancel actions](https://api-docs.cognite.com/20230101-beta/tag/Integration-Actions/operation/cancel_actions)
   *
   * Only pending, running and cancel-pending actions can be cancelled.
   *
   * ```js
   * const actions = await client.integrations.actions.cancel([
   *   { externalId: 'restart-1' },
   * ]);
   * ```
   */
  public cancel = (
    ids: ExternalId[],
    params?: IntegrationActionRetrieveParams
  ): Promise<IntegrationAction[]> => {
    return this.retrieveInChunks(ids, params, this.url('cancel'));
  };
}
