// Copyright 2026 Cognite AS

import {
  BaseResourceAPI,
  type HttpQueryParams,
  type ItemsWrapper,
  promiseAllWithData,
} from '@cognite/sdk-core';

/**
 * Shared behaviour of the signals sub-APIs that write in bulk: every create,
 * update, retrieve and delete request accepts a limited number of items, so
 * larger inputs are split into parallel requests.
 */
export abstract class SignalResourceAPI<
  ResponseType,
> extends BaseResourceAPI<ResponseType> {
  /** Maximum number of items the API accepts per request. */
  protected abstract readonly chunkSize: number;

  protected createInChunks<RequestType>(items: RequestType[]) {
    return this.callEndpointWithMergeAndTransform(items, (data) =>
      promiseAllWithData(
        BaseResourceAPI.chunk(data, this.chunkSize),
        (chunk) =>
          this.post<ItemsWrapper<ResponseType[]>>(this.url(), {
            data: { items: chunk },
          }),
        true
      )
    );
  }

  protected updateInChunks<ChangeType>(changes: ChangeType[]) {
    return this.callEndpointWithMergeAndTransform(changes, (data) =>
      this.postInParallelWithAutomaticChunking({
        path: this.updateUrl,
        items: data,
        chunkSize: this.chunkSize,
      })
    );
  }

  protected retrieveInChunks<IdType>(
    ids: IdType[],
    params: HttpQueryParams = {}
  ) {
    return this.callEndpointWithMergeAndTransform(ids, (data) =>
      this.postInParallelWithAutomaticChunking({
        path: this.byIdsUrl,
        items: data,
        params,
        chunkSize: this.chunkSize,
      })
    );
  }

  protected async deleteInChunks<IdType>(
    ids: IdType[],
    params: HttpQueryParams = {}
  ) {
    if (ids.length === 0) {
      return {};
    }
    const responses = await this.postInParallelWithAutomaticChunking({
      path: this.deleteUrl,
      items: ids,
      params,
      chunkSize: this.chunkSize,
    });
    return this.addToMapAndReturn({}, responses[0]);
  }
}
