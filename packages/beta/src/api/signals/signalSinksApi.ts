// Copyright 2026 Cognite AS

import type { CursorAndAsyncIterator, FilterQuery } from '@cognite/sdk-core';
import { SignalResourceAPI } from './signalResourceApi';
import type {
  SignalConcreteSinkId,
  SignalSink,
  SignalSinkChange,
  SignalSinkCreate,
  SignalSinkDeleteParams,
  SignalSinkRef,
  SignalSinkRetrieveParams,
} from './types';

export class SignalSinksAPI extends SignalResourceAPI<SignalSink> {
  protected readonly chunkSize = 100;

  /**
   * [Create sinks](https://api-docs.cognite.com/20230101-beta/tag/Signals/operation/createSignalSinks)
   *
   * Up to 100 sinks per request.
   *
   * ```js
   * const sinks = await client.signals.sinks.create([
   *   { type: 'email', externalId: 'ops-team', emailAddress: 'ops@example.com' },
   *   { type: 'user', externalId: 'jane.doe' },
   * ]);
   * ```
   */
  public create = (items: SignalSinkCreate[]): Promise<SignalSink[]> => {
    return this.createInChunks(items);
  };

  /**
   * [List sinks](https://api-docs.cognite.com/20230101-beta/tag/Signals/operation/listSignalSinks)
   *
   * With only the `current_user` scope, this returns just the sink of the
   * user making the request, if it exists.
   *
   * ```js
   * const sinks = await client.signals.sinks
   *   .list()
   *   .autoPagingToArray({ limit: Infinity });
   * ```
   */
  public list = (query?: FilterQuery): CursorAndAsyncIterator<SignalSink> => {
    return this.listEndpoint(this.callListEndpointWithGet, query);
  };

  /**
   * [Retrieve sinks](https://api-docs.cognite.com/20230101-beta/tag/Signals/operation/retrieveSignalSinksByIds)
   *
   * Up to 100 sinks per request.
   *
   * ```js
   * const sinks = await client.signals.sinks.retrieve([
   *   { type: 'email', externalId: 'ops-team' },
   *   { type: 'current_user', externalId: 'me' },
   * ]);
   * ```
   */
  public retrieve = (
    ids: SignalSinkRef[],
    params?: SignalSinkRetrieveParams
  ): Promise<SignalSink[]> => {
    return this.retrieveInChunks(ids, params);
  };

  /**
   * [Update sinks](https://api-docs.cognite.com/20230101-beta/tag/Signals/operation/updateSignalSinks)
   *
   * Up to 100 sinks per request.
   *
   * ```js
   * const sinks = await client.signals.sinks.update([
   *   {
   *     type: 'email',
   *     externalId: 'ops-team',
   *     update: { emailAddress: { set: 'new-ops@example.com' } },
   *   },
   * ]);
   * ```
   */
  public update = (changes: SignalSinkChange[]): Promise<SignalSink[]> => {
    return this.updateInChunks(changes);
  };

  /**
   * [Delete sinks](https://api-docs.cognite.com/20230101-beta/tag/Signals/operation/deleteSignalSinks)
   *
   * Up to 100 sinks per request.
   *
   * ```js
   * await client.signals.sinks.delete([{ type: 'email', externalId: 'ops-team' }], {
   *   ignoreUnknownIds: true,
   * });
   * ```
   */
  public delete = (
    ids: SignalConcreteSinkId[],
    params?: SignalSinkDeleteParams
  ): Promise<object> => {
    return this.deleteInChunks(ids, params);
  };
}
