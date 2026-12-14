// Copyright 2026 Cognite AS

import {
  BaseResourceAPI,
  type CDFHttpClient,
  type CursorAndAsyncIterator,
  type MetadataMap,
} from '@cognite/sdk-core';
import { SignalSinksAPI } from './signalSinksApi';
import { SignalSubscriptionsAPI } from './signalSubscriptionsApi';
import { SignalTopicsAPI } from './signalTopicsApi';
import type {
  Signal,
  SignalListQuery,
  SignalSyncRequest,
  SignalSyncResponse,
} from './types';

/**
 * [Signals](https://api-docs.cognite.com/20230101-beta/tag/Signals):
 * notifications that something happened in a CDF process, delivered to sinks
 * through subscriptions.
 */
export class SignalsAPI extends BaseResourceAPI<Signal> {
  private readonly sinksApi: SignalSinksAPI;
  private readonly subscriptionsApi: SignalSubscriptionsAPI;
  private readonly topicsApi: SignalTopicsAPI;

  /** @hidden */
  constructor(resourcePath: string, ...args: [CDFHttpClient, MetadataMap]) {
    super(resourcePath, ...args);
    this.sinksApi = new SignalSinksAPI(`${resourcePath}/sinks`, ...args);
    this.subscriptionsApi = new SignalSubscriptionsAPI(
      `${resourcePath}/subscriptions`,
      ...args
    );
    this.topicsApi = new SignalTopicsAPI(`${resourcePath}/topics`, ...args);
  }

  /** Destinations signals are delivered to: an e-mail address or a user. */
  public get sinks() {
    return this.sinksApi;
  }

  /** Tie sinks to topics, with a filter for which signals to receive. */
  public get subscriptions() {
    return this.subscriptionsApi;
  }

  /** The types of CDF resource that can emit signals. */
  public get topics() {
    return this.topicsApi;
  }

  /**
   * [List signals](https://api-docs.cognite.com/20230101-beta/tag/Signals/operation/listSignals)
   *
   * Lists the signals that were delivered to a sink. The cursor is temporary,
   * so don't store it. To keep a position, use `sync`.
   *
   * ```js
   * const signals = await client.signals
   *   .list({ sink: { type: 'current_user', externalId: 'me' }, limit: 100 })
   *   .autoPagingToArray({ limit: Infinity });
   * ```
   */
  public list = (query: SignalListQuery): CursorAndAsyncIterator<Signal> => {
    return this.listEndpoint(this.callListEndpointWithPost, query);
  };

  /**
   * [Sync signals](https://api-docs.cognite.com/20230101-beta/tag/Signals/operation/syncSignals)
   *
   * Fetches the signals that arrived after the previous sync. The returned
   * cursor is persistent, so you can store and reuse it. A cursor is always
   * returned; when `moreData` is true, call again right away.
   *
   * ```js
   * const page = await client.signals.sync({
   *   sink: { type: 'current_user', externalId: 'me' },
   *   cursor: storedCursor,
   * });
   * storedCursor = page.nextCursor;
   * ```
   */
  public sync = async (
    request: SignalSyncRequest
  ): Promise<SignalSyncResponse> => {
    const response = await this.post<SignalSyncResponse>(this.url('sync'), {
      data: request,
    });
    return this.addToMapAndReturn(response.data, response);
  };
}
