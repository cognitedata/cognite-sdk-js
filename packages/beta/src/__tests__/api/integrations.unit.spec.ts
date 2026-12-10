// Copyright 2026 Cognite AS

import nock from 'nock';
import { beforeEach, describe, expect, test } from 'vitest';
import { mockBaseUrl } from '../../../../core/src/__tests__/testUtils';
import type {
  Integration,
  IntegrationAction,
  IntegrationChange,
  IntegrationConfigRevision,
  IntegrationCreate,
  IntegrationErrorRead,
  IntegrationTaskHistory,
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

  const integrationsPath = /\/integrations\/?$/;

  const mockAction = {
    externalId: 'restart-1',
    actionName: 'start_my_task',
    status: 'pending',
    createdTime: 1730204346000,
    lastUpdatedTime: 1730204346000,
  } satisfies IntegrationAction;

  const mockConfig = {
    externalId: 'my-integration',
    revision: 3,
    config: 'logger: {}',
    createdTime: 1730204346000,
  } satisfies IntegrationConfigRevision;

  beforeEach(() => {
    client = setupMockableClient();
    nock.cleanAll();
  });

  describe('integrations', () => {
    test('create', async () => {
      nock(mockBaseUrl)
        .post(integrationsPath, { items: [createBody] })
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

    test('startup', async () => {
      const request = {
        externalId: 'my-integration',
        extractor: { externalId: 'my-extractor' },
        activeConfigRevision: 'local' as const,
      };
      nock(mockBaseUrl)
        .post(/\/integrations\/startup$/, request)
        .once()
        .reply(200, { externalId: 'my-integration', lastConfigRevision: 2 });

      const response = await client.integrations.startup(request);

      expect(response.lastConfigRevision).toBe(2);
    });

    test('checkin', async () => {
      const request = {
        externalId: 'my-integration',
        taskEvents: [
          {
            type: 'started' as const,
            name: 'my-task',
            timestamp: 1730204346000,
          },
        ],
      };
      nock(mockBaseUrl)
        .post(/\/integrations\/checkin$/, request)
        .once()
        .reply(200, {
          externalId: 'my-integration',
          pendingActions: [mockAction],
        });

      const response = await client.integrations.checkin(request);

      expect(response.pendingActions).toEqual([mockAction]);
    });
  });

  test.each([
    {
      name: 'create',
      chunkSize: 20,
      path: integrationsPath,
      makeItem: (i: number) => ({ ...createBody, externalId: `item-${i}` }),
      call: (items: IntegrationCreate[]) => client.integrations.create(items),
    },
    {
      name: 'update',
      chunkSize: 20,
      path: /\/integrations\/update$/,
      makeItem: (i: number) =>
        ({
          externalId: `item-${i}`,
          update: { name: { set: 'name' } },
        }) satisfies IntegrationChange,
      call: (items: IntegrationChange[]) => client.integrations.update(items),
    },
    {
      name: 'retrieve',
      chunkSize: 100,
      path: /\/integrations\/byids$/,
      makeItem: (i: number) => ({ externalId: `item-${i}` }),
      call: (items: { externalId: string }[]) =>
        client.integrations.retrieve(items),
    },
    {
      name: 'delete',
      chunkSize: 100,
      path: /\/integrations\/delete$/,
      makeItem: (i: number) => ({ externalId: `item-${i}` }),
      call: (items: { externalId: string }[]) =>
        client.integrations.delete(items),
    },
  ])(
    '$name sends at most $chunkSize items per request',
    async ({ chunkSize, path, makeItem, call }) => {
      const items = Array.from({ length: chunkSize + 1 }, (_, i) =>
        makeItem(i)
      );
      const firstChunk = nock(mockBaseUrl)
        .post(path, (body) => body.items.length === chunkSize)
        .once()
        .reply(200, { items: [] });
      const secondChunk = nock(mockBaseUrl)
        .post(path, (body) => body.items.length === 1)
        .once()
        .reply(200, { items: [] });

      // biome-ignore lint/suspicious/noExplicitAny: items type varies per case
      await call(items as any);
      expect(firstChunk.isDone() && secondChunk.isDone()).toBe(true);
    }
  );

  test('retrieve keeps ignoreUnknownIds on every chunk', async () => {
    const ids = Array.from({ length: 101 }, (_, i) => ({
      externalId: `item-${i}`,
    }));
    const scope = nock(mockBaseUrl)
      .post(/\/integrations\/byids$/, (body) => body.ignoreUnknownIds === true)
      .times(2)
      .reply(200, { items: [] });

    await client.integrations.retrieve(ids, { ignoreUnknownIds: true });

    expect(scope.isDone()).toBe(true);
  });

  test('delete without IDs sends no request', async () => {
    expect(await client.integrations.delete([])).toEqual({});
  });

  describe('tasks', () => {
    const history = {
      externalId: 'run-1',
      taskName: 'my-task',
      errorCount: 0,
      warningCount: 1,
      fatalCount: 0,
      startTime: 1730204346000,
    } satisfies IntegrationTaskHistory;

    test('history', async () => {
      nock(mockBaseUrl)
        .get(/\/integrations\/history$/)
        .query({ externalId: 'my-integration', lastPerTask: 'true' })
        .once()
        .reply(200, { items: [history], nextCursor: 'next' });

      const response = await client.integrations.tasks.history({
        externalId: 'my-integration',
        lastPerTask: true,
      });

      expect(response.items).toEqual([history]);
      expect(response.nextCursor).toBe('next');
    });

    test('sync', async () => {
      nock(mockBaseUrl)
        .get(/\/integrations\/sync$/)
        .query({
          externalId: 'my-integration',
          includeErrors: 'true',
          cursor: 'c1',
        })
        .once()
        .reply(200, { nextCursor: 'c2', moreData: false, errors: [] });

      const response = await client.integrations.tasks.sync({
        externalId: 'my-integration',
        includeErrors: true,
        cursor: 'c1',
      });

      expect(response).toEqual({
        nextCursor: 'c2',
        moreData: false,
        errors: [],
      });
    });
  });

  describe('actions', () => {
    test('create sends the integration external ID as a query parameter', async () => {
      const items = [{ externalId: 'restart-1', actionName: 'start_my_task' }];
      nock(mockBaseUrl)
        .post(/\/integrations\/actions\/?$/, { items })
        .query({ externalId: 'my-integration' })
        .once()
        .reply(201, { items: [mockAction] });

      const response = await client.integrations.actions.create(
        'my-integration',
        items
      );

      expect(response).toEqual([mockAction]);
    });

    test('list', async () => {
      nock(mockBaseUrl)
        .get(/\/integrations\/actions\/?$/)
        .query({ externalId: 'my-integration', includeCompleted: 'false' })
        .once()
        .reply(200, { items: [mockAction] });

      const response = await client.integrations.actions.list({
        externalId: 'my-integration',
        includeCompleted: false,
      });

      expect(response.items).toEqual([mockAction]);
    });

    test('retrieve', async () => {
      nock(mockBaseUrl)
        .post(/\/integrations\/actions\/byids$/, {
          items: [{ externalId: 'restart-1' }],
        })
        .once()
        .reply(200, { items: [mockAction] });

      const response = await client.integrations.actions.retrieve([
        { externalId: 'restart-1' },
      ]);

      expect(response).toEqual([mockAction]);
    });

    test('cancel', async () => {
      const canceled = { ...mockAction, status: 'cancel_pending' };
      nock(mockBaseUrl)
        .post(/\/integrations\/actions\/cancel$/, {
          items: [{ externalId: 'restart-1' }],
          ignoreUnknownIds: true,
        })
        .once()
        .reply(200, { items: [canceled] });

      const response = await client.integrations.actions.cancel(
        [{ externalId: 'restart-1' }],
        { ignoreUnknownIds: true }
      );

      expect(response[0].status).toBe('cancel_pending');
    });

    test.each([
      {
        name: 'create',
        chunkSize: 20,
        path: /\/integrations\/actions\/?$/,
        makeItem: (i: number) => ({
          externalId: `item-${i}`,
          actionName: 'start_my_task',
        }),
        call: (items: { externalId: string; actionName: string }[]) =>
          client.integrations.actions.create('my-integration', items),
      },
      {
        name: 'retrieve',
        chunkSize: 100,
        path: /\/integrations\/actions\/byids$/,
        makeItem: (i: number) => ({ externalId: `item-${i}` }),
        call: (items: { externalId: string }[]) =>
          client.integrations.actions.retrieve(items),
      },
      {
        name: 'cancel',
        chunkSize: 100,
        path: /\/integrations\/actions\/cancel$/,
        makeItem: (i: number) => ({ externalId: `item-${i}` }),
        call: (items: { externalId: string }[]) =>
          client.integrations.actions.cancel(items),
      },
    ])(
      '$name sends at most $chunkSize items per request',
      async ({ chunkSize, path, makeItem, call }) => {
        const items = Array.from({ length: chunkSize + 1 }, (_, i) =>
          makeItem(i)
        );
        const firstChunk = nock(mockBaseUrl)
          .post(path, (body) => body.items.length === chunkSize)
          .query(true)
          .once()
          .reply(200, { items: [] });
        const secondChunk = nock(mockBaseUrl)
          .post(path, (body) => body.items.length === 1)
          .query(true)
          .once()
          .reply(200, { items: [] });

        // biome-ignore lint/suspicious/noExplicitAny: items type varies per case
        await call(items as any);
        expect(firstChunk.isDone() && secondChunk.isDone()).toBe(true);
      }
    );
  });

  describe('config', () => {
    test('create posts a single object', async () => {
      const body = { externalId: 'my-integration', config: 'logger: {}' };
      nock(mockBaseUrl)
        .post(/\/integrations\/config\/?$/, body)
        .once()
        .reply(200, mockConfig);

      const response = await client.integrations.config.create(body);

      expect(response).toEqual(mockConfig);
    });

    test('retrieve a revision', async () => {
      nock(mockBaseUrl)
        .get(/\/integrations\/config\/?$/)
        .query({ externalId: 'my-integration', revision: '3' })
        .once()
        .reply(200, mockConfig);

      const response = await client.integrations.config.retrieve(
        'my-integration',
        3
      );

      expect(response.revision).toBe(3);
    });

    test('retrieve the latest revision omits the revision parameter', async () => {
      nock(mockBaseUrl)
        .get(/\/integrations\/config\/?$/)
        .query((query) => !('revision' in query))
        .once()
        .reply(200, mockConfig);

      const response =
        await client.integrations.config.retrieve('my-integration');

      expect(response).toEqual(mockConfig);
    });

    test('listRevisions', async () => {
      const { config: _config, ...metadata } = mockConfig;
      nock(mockBaseUrl)
        .get(/\/integrations\/config\/revisions$/)
        .query({ externalId: 'my-integration' })
        .once()
        .reply(200, { items: [metadata] });

      const response = await client.integrations.config.listRevisions({
        externalId: 'my-integration',
      });

      expect(response).toEqual([metadata]);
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
