// Copyright 2026 Cognite AS

import nock from 'nock';
import { beforeEach, describe, expect, test } from 'vitest';
import { mockBaseUrl } from '../../../../core/src/__tests__/testUtils';
import type {
  Integration,
  IntegrationCreate,
  IntegrationErrorRead,
} from '../../api/integrations/types';
import type CogniteClient from '../../cogniteClient';
import { setupMockableClient } from '../testUtils';

describe('Integrations unit test', () => {
  let client: CogniteClient;

  const createBody = {
    externalId: 'my-integration',
    extractor: { externalId: 'cognite-opcua', version: '1.2.3' },
  } satisfies IntegrationCreate;

  const mockIntegration = {
    ...createBody,
    allowedNotSeenMinutes: 1440,
    activeConfigRevision: 'local',
    createdTime: 1730204346000,
    lastUpdatedTime: 1730204346000,
  } satisfies Integration;

  beforeEach(() => {
    client = setupMockableClient();
    nock.cleanAll();
  });

  describe('integrations', () => {
    test('create', async () => {
      nock(mockBaseUrl)
        .post(/\/integrations\/?$/, { items: [createBody] })
        .once()
        .reply(200, { items: [mockIntegration] });

      const items = await client.integrations.create([createBody]);

      expect(items).toEqual([mockIntegration]);
    });

    test('list', async () => {
      nock(mockBaseUrl)
        .get(/\/integrations\/?$/)
        .query({ limit: '10', cursor: 'abc' })
        .once()
        .reply(200, { items: [mockIntegration], nextCursor: 'next' });

      const response = await client.integrations.list({
        limit: 10,
        cursor: 'abc',
      });

      expect(response.items).toEqual([mockIntegration]);
      expect(response.nextCursor).toBe('next');
    });

    test('retrieve', async () => {
      nock(mockBaseUrl)
        .post(/\/integrations\/byids$/, {
          items: [{ externalId: 'my-integration' }],
          ignoreUnknownIds: true,
        })
        .once()
        .reply(200, { items: [mockIntegration] });

      const items = await client.integrations.retrieve(
        [{ externalId: 'my-integration' }],
        { ignoreUnknownIds: true }
      );

      expect(items).toEqual([mockIntegration]);
    });

    test('update', async () => {
      const changes = [
        {
          externalId: 'my-integration',
          update: {
            name: { set: 'My integration' },
            description: { setNull: true as const },
          },
        },
      ];
      nock(mockBaseUrl)
        .post(/\/integrations\/update$/, { items: changes })
        .once()
        .reply(200, {
          items: [{ ...mockIntegration, name: 'My integration' }],
        });

      const items = await client.integrations.update(changes);

      expect(items[0].name).toBe('My integration');
    });

    test('delete', async () => {
      nock(mockBaseUrl)
        .post(/\/integrations\/delete$/, {
          items: [{ externalId: 'my-integration' }],
          ignoreUnknownIds: true,
        })
        .once()
        .reply(200, {});

      await client.integrations.delete([{ externalId: 'my-integration' }], {
        ignoreUnknownIds: true,
      });
    });
  });

  describe('errors', () => {
    test('list', async () => {
      const error = {
        type: 'general',
        externalId: 'my-integration',
        level: 'error',
        description: 'Something failed',
        details: 'Stack trace',
        startTime: 1730204346000,
      } satisfies IntegrationErrorRead;
      nock(mockBaseUrl)
        .get(/\/integrations\/errors\/?$/)
        .query({ externalId: 'my-integration', task: 'my-task' })
        .once()
        .reply(200, { items: [error], nextCursor: 'next' });

      const response = await client.integrations.errors.list({
        externalId: 'my-integration',
        task: 'my-task',
      });

      expect(response.items).toEqual([error]);
      expect(response.nextCursor).toBe('next');
    });
  });
});
