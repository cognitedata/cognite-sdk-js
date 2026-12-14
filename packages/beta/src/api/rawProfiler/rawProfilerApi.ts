// Copyright 2026 Cognite AS

import { BaseResourceAPI } from '@cognite/sdk-core';
import type { RawProfile, RawProfileRequest } from './types';

export class RawProfilerAPI extends BaseResourceAPI<RawProfile> {
  /**
   * Run profiling on a RAW table (`POST /profiler/raw`).
   *
   * ```js
   * const profile = await client.rawProfiler.profile({
   *   database: 'my_database',
   *   table: 'my_table',
   *   limit: 1000,
   * });
   * ```
   */
  public profile = async (request: RawProfileRequest): Promise<RawProfile> => {
    const response = await this.post<RawProfile>(this.url(), {
      data: request,
    });
    return this.addToMapAndReturn(response.data, response);
  };
}
