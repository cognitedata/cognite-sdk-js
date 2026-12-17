// Copyright 2026 Cognite AS

import { CogniteError } from '@cognite/sdk-core';
import nock from 'nock';
import { beforeEach, describe, expect, test } from 'vitest';
import { mockBaseUrl } from '../../../../core/src/__tests__/testUtils';
import type CogniteClientAlpha from '../../cogniteClient';
import type { RawProfile, RawProfileRequest } from '../../types';
import { setupMockableClient } from '../testUtils';

describe('RAW profiler API unit tests', () => {
  let client: CogniteClientAlpha;
  const basePath = /\/api\/v1\/projects\/[^/]+\/profiler\/raw$/;

  const sampleProfile: RawProfile = {
    rowCount: 100,
    isComplete: true,
    columns: {
      name: {
        count: 100,
        nullCount: 0,
        boolean: null,
        number: null,
        string: {
          lengthRange: [3, 12],
          distinctCount: 50,
          lengthHistogram: [
            [3, 6, 12],
            [10, 60, 30],
          ],
          valueCounts: [
            ['alpha', 'beta'],
            [20, 15],
          ],
          count: 100,
        },
        vector: null,
        object: null,
      },
      value: {
        count: 95,
        nullCount: 5,
        boolean: null,
        number: {
          valueRange: [0.5, 99.5],
          distinctCount: 80,
          valueCounts: { '1.0': 10, '2.0': 5 },
          histogram: [
            [0, 50, 100],
            [40, 55],
          ],
          count: 95,
          mean: 48.2,
          std: 25.1,
          median: 49.0,
        },
        string: null,
        vector: null,
        object: null,
      },
      active: {
        count: 100,
        nullCount: 0,
        boolean: {
          trueCount: 70,
          count: 100,
        },
        number: null,
        string: null,
        vector: null,
        object: null,
      },
      tags: {
        count: 100,
        nullCount: 0,
        boolean: null,
        number: null,
        string: null,
        vector: {
          lengthRange: [0, 5],
          lengthHistogram: [
            [0, 1, 2],
            [10, 50, 40],
          ],
          count: 100,
        },
        object: null,
      },
      metadata: {
        count: 100,
        nullCount: 0,
        boolean: null,
        number: null,
        string: null,
        vector: null,
        object: {
          keyCountRange: [1, 4],
          keyCountHistogram: [
            [1, 2, 4],
            [20, 50, 30],
          ],
          count: 100,
        },
      },
    },
  };

  beforeEach(() => {
    nock.cleanAll();
    client = setupMockableClient();
  });

  test('profile without limit', async () => {
    const request: RawProfileRequest = {
      database: 'my_db',
      table: 'my_table',
    };

    nock(mockBaseUrl)
      .post(basePath, { database: 'my_db', table: 'my_table' })
      .matchHeader('cdf-version', '20230101-alpha')
      .once()
      .reply(200, sampleProfile);

    const profile = await client.rawProfiler.profile(request);
    expect(profile).toEqual(sampleProfile);
    expect(nock.isDone()).toBe(true);
  });

  test('profile with limit', async () => {
    const request: RawProfileRequest = {
      database: 'my_db',
      table: 'my_table',
      limit: 1000,
    };

    nock(mockBaseUrl)
      .post(basePath, { database: 'my_db', table: 'my_table', limit: 1000 })
      .matchHeader('cdf-version', '20230101-alpha')
      .once()
      .reply(200, sampleProfile);

    const profile = await client.rawProfiler.profile(request);
    expect(profile).toEqual(sampleProfile);
    expect(profile.isComplete).toBe(true);
    expect(nock.isDone()).toBe(true);
  });

  test('profile returns isComplete false when profiling stops early', async () => {
    const request: RawProfileRequest = {
      database: 'my_db',
      table: 'large_table',
    };

    nock(mockBaseUrl)
      .post(basePath, { database: 'my_db', table: 'large_table' })
      .matchHeader('cdf-version', '20230101-alpha')
      .once()
      .reply(200, { ...sampleProfile, isComplete: false });

    const profile = await client.rawProfiler.profile(request);
    expect(profile.isComplete).toBe(false);
    expect(nock.isDone()).toBe(true);
  });

  test('profile surfaces API errors as CogniteError', async () => {
    const request: RawProfileRequest = {
      database: 'missing_db',
      table: 'missing_table',
    };

    nock(mockBaseUrl)
      .post(basePath, { database: 'missing_db', table: 'missing_table' })
      .matchHeader('cdf-version', '20230101-alpha')
      .once()
      .reply(404, {
        error: {
          code: 404,
          message: 'Table not found',
        },
      });

    await expect(client.rawProfiler.profile(request)).rejects.toBeInstanceOf(
      CogniteError
    );
    expect(nock.isDone()).toBe(true);
  });
});
