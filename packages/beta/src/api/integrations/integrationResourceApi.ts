// Copyright 2026 Cognite AS

import type { IgnoreUnknownIds } from '@cognite/sdk';
import {
  BaseResourceAPI,
  type ExternalId,
  type HttpQueryParams,
  type ItemsWrapper,
  promiseAllWithData,
} from '@cognite/sdk-core';

const WRITE_CHUNK_SIZE = 20;
const READ_CHUNK_SIZE = 100;

/**
 * Shared behaviour of the integrations sub-APIs: they identify items by
 * external ID, and accept at most 20 items per create or update request and
 * 100 per retrieve or delete request.
 */
export abstract class IntegrationResourceAPI<
  ResponseType,
> extends BaseResourceAPI<ResponseType> {
  protected createInChunks<RequestType>(
    items: RequestType[],
    queryParams?: HttpQueryParams
  ) {
    return this.callEndpointWithMergeAndTransform(items, (data) =>
      promiseAllWithData(
        BaseResourceAPI.chunk(data, WRITE_CHUNK_SIZE),
        (chunk) =>
          this.post<ItemsWrapper<ResponseType[]>>(this.url(), {
            data: { items: chunk },
            params: queryParams,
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
        chunkSize: WRITE_CHUNK_SIZE,
      })
    );
  }

  protected retrieveInChunks(
    ids: ExternalId[],
    params: IgnoreUnknownIds = {},
    path: string = this.byIdsUrl
  ) {
    return this.callEndpointWithMergeAndTransform(ids, (data) =>
      this.postInParallelWithAutomaticChunking({
        path,
        items: data,
        params,
        chunkSize: READ_CHUNK_SIZE,
      })
    );
  }

  protected async deleteInChunks(
    ids: ExternalId[],
    params: IgnoreUnknownIds = {}
  ) {
    if (ids.length === 0) {
      return {};
    }
    const responses = await this.postInParallelWithAutomaticChunking({
      path: this.deleteUrl,
      items: ids,
      params,
      chunkSize: READ_CHUNK_SIZE,
    });
    return this.addToMapAndReturn({}, responses[0]);
  }
}
