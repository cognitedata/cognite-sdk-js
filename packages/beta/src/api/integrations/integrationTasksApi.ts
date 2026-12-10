// Copyright 2026 Cognite AS

import {
  BaseResourceAPI,
  type CursorAndAsyncIterator,
  type CursorResponse,
} from '@cognite/sdk-core';
import type {
  IntegrationSyncQuery,
  IntegrationSyncResponse,
  IntegrationTaskHistory,
  IntegrationTaskHistoryQuery,
} from './types';

export class IntegrationTasksAPI extends BaseResourceAPI<IntegrationTaskHistory> {
  /**
   * [Get task history](https://api-docs.cognite.com/20230101-beta/tag/Integration-Tasks/operation/get_integration_task_history)
   *
   * ```js
   * const history = await client.integrations.tasks.history({
   *   externalId: 'my-integration',
   *   lastPerTask: true,
   * });
   * ```
   */
  public history = (
    query?: IntegrationTaskHistoryQuery
  ): CursorAndAsyncIterator<IntegrationTaskHistory> => {
    return this.listEndpoint(
      (scope?: IntegrationTaskHistoryQuery) =>
        this.get<CursorResponse<IntegrationTaskHistory[]>>(
          this.url('history'),
          { params: scope }
        ),
      query
    );
  };

  /**
   * [Sync integration history](https://api-docs.cognite.com/20230101-beta/tag/Integration-Tasks/operation/sync_integration_history)
   *
   * Meant for incremental polling. Pass the returned `nextCursor` back to get
   * only what changed. A cursor is always returned; when `moreData` is false,
   * wait a while before calling again.
   *
   * ```js
   * let cursor;
   * const page = await client.integrations.tasks.sync({
   *   externalId: 'my-integration',
   *   includeErrors: true,
   *   includeTaskUpdates: true,
   *   cursor,
   * });
   * cursor = page.nextCursor;
   * ```
   */
  public sync = async (
    query: IntegrationSyncQuery
  ): Promise<IntegrationSyncResponse> => {
    const response = await this.get<IntegrationSyncResponse>(this.url('sync'), {
      params: query,
    });
    return this.addToMapAndReturn(response.data, response);
  };
}
