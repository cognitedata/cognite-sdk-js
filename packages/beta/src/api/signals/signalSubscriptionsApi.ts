// Copyright 2026 Cognite AS

import type {
  CursorAndAsyncIterator,
  CursorResponse,
  ExternalId,
} from '@cognite/sdk-core';
import { SignalResourceAPI } from './signalResourceApi';
import type {
  SignalSubscription,
  SignalSubscriptionChange,
  SignalSubscriptionCreate,
  SignalSubscriptionDeleteParams,
  SignalSubscriptionFilterQuery,
} from './types';

export class SignalSubscriptionsAPI extends SignalResourceAPI<SignalSubscription> {
  protected readonly chunkSize = 10;

  /**
   * [Create subscriptions](https://api-docs.cognite.com/20230101-beta/tag/Signals/operation/createSignalSubscriptions)
   *
   * A subscription ties a sink to a topic, with a filter for which signals
   * are pushed to the sink. Up to 10 subscriptions per request.
   *
   * ```js
   * const subscriptions = await client.signals.subscriptions.create([
   *   {
   *     externalId: 'ops-extractor-errors',
   *     sink: { type: 'email', externalId: 'ops-team' },
   *     filter: {
   *       topic: 'cognite_integrations',
   *       resource: 'my-integration',
   *       severity: 'error',
   *     },
   *   },
   * ]);
   * ```
   */
  public create = (
    items: SignalSubscriptionCreate[]
  ): Promise<SignalSubscription[]> => {
    return this.createInChunks(items);
  };

  /**
   * [Filter subscriptions](https://api-docs.cognite.com/20230101-beta/tag/Signals/operation/filterSignalSubscriptions)
   *
   * ```js
   * const subscriptions = await client.signals.subscriptions
   *   .filter({
   *     filter: {
   *       topic: 'cognite_integrations',
   *       sink: { type: 'email', externalId: 'ops-team' },
   *     },
   *   })
   *   .autoPagingToArray({ limit: Infinity });
   * ```
   */
  public filter = (
    query?: SignalSubscriptionFilterQuery
  ): CursorAndAsyncIterator<SignalSubscription> => {
    return this.listEndpoint(
      (scope?: SignalSubscriptionFilterQuery) =>
        this.post<CursorResponse<SignalSubscription[]>>(this.url('list'), {
          data: scope ?? {},
        }),
      query
    );
  };

  /**
   * [Update subscriptions](https://api-docs.cognite.com/20230101-beta/tag/Signals/operation/updateSignalSubscriptions)
   *
   * The new filter must fit the topic of the existing subscription. Up to 10
   * subscriptions per request.
   *
   * ```js
   * const subscriptions = await client.signals.subscriptions.update([
   *   {
   *     externalId: 'ops-extractor-errors',
   *     update: { filter: { set: { resource: 'my-integration', severity: 'warning' } } },
   *   },
   * ]);
   * ```
   */
  public update = (
    changes: SignalSubscriptionChange[]
  ): Promise<SignalSubscription[]> => {
    return this.updateInChunks(changes);
  };

  /**
   * [Delete subscriptions](https://api-docs.cognite.com/20230101-beta/tag/Signals/operation/deleteSignalSubscriptions)
   *
   * Up to 10 subscriptions per request.
   *
   * ```js
   * await client.signals.subscriptions.delete(
   *   [{ externalId: 'ops-extractor-errors' }],
   *   { ignoreUnknownIds: true }
   * );
   * ```
   */
  public delete = (
    ids: ExternalId[],
    params?: SignalSubscriptionDeleteParams
  ): Promise<object> => {
    return this.deleteInChunks(ids, params);
  };
}
