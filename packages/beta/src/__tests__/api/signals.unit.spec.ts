// Copyright 2026 Cognite AS

import nock from 'nock';
import { beforeEach, describe, expect, test } from 'vitest';
import { mockBaseUrl } from '../../../../core/src/__tests__/testUtils';
import type {
  Signal,
  SignalEmailSink,
  SignalSinkCreate,
  SignalSubscription,
  SignalSubscriptionChange,
  SignalSubscriptionCreate,
  SignalTopic,
} from '../../api/signals/types';
import type CogniteClient from '../../cogniteClient';
import { setupMockableClient } from '../testUtils';

describe('Signals unit test', () => {
  let client: CogniteClient;

  const createBody = {
    type: 'email',
    externalId: 'ops-team',
    emailAddress: 'ops@example.com',
  } satisfies SignalSinkCreate;

  const mockSink = {
    ...createBody,
    createdTime: 1730204346000,
    lastUpdatedTime: 1730204346000,
  } satisfies SignalEmailSink;

  const subscriptionBody = {
    externalId: 'ops-extractor-errors',
    sink: { type: 'email', externalId: 'ops-team' },
    filter: {
      topic: 'cognite_integrations',
      resource: 'my-integration',
      severity: 'error',
    },
  } satisfies SignalSubscriptionCreate;

  const mockSubscription = {
    ...subscriptionBody,
    createdTime: 1730204346000,
    lastUpdatedTime: 1730204346000,
  } satisfies SignalSubscription;

  const mockSignal = {
    topic: 'cognite_integrations',
    sink: { type: 'email', externalId: 'ops-team' },
    externalId: 'signal-1',
    severity: 'error',
    resourceId: 'my-integration',
    category: 'extractor_down',
    metadata: { taskName: 'my-task', startTime: 1730204346000 },
    message: 'The extractor stopped reporting',
  } satisfies Signal;

  beforeEach(() => {
    client = setupMockableClient();
    nock.cleanAll();
  });

  describe('signals', () => {
    const sink = { type: 'current_user' as const, externalId: 'me' };

    test('list posts the sink, topic, limit and cursor in the body', async () => {
      const query = {
        sink,
        topic: 'cognite_integrations' as const,
        limit: 500,
        cursor: 'abc',
      };
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/list$/, query)
        .once()
        .reply(200, { items: [mockSignal], nextCursor: 'next' });

      const response = await client.signals.list(query);

      expect(response.items).toEqual([mockSignal]);
      expect(response.nextCursor).toBe('next');
    });

    test('narrowing on topic gives the topic-specific metadata', async () => {
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/list$/)
        .once()
        .reply(200, { items: [mockSignal] });

      const response = await client.signals.list({ sink });

      const [signal] = response.items;
      if (signal.topic === 'cognite_integrations') {
        expect(signal.metadata.taskName).toBe('my-task');
      } else {
        expect.unreachable('expected an integrations signal');
      }
    });

    test('sync returns the cursor and the moreData flag', async () => {
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/sync$/, { sink, cursor: 'c1' })
        .once()
        .reply(200, {
          items: [mockSignal],
          nextCursor: 'c2',
          moreData: true,
        });

      const response = await client.signals.sync({ sink, cursor: 'c1' });

      expect(response).toEqual({
        items: [mockSignal],
        nextCursor: 'c2',
        moreData: true,
      });
    });

    test('sync without a cursor starts from the beginning', async () => {
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/sync$/, { sink })
        .once()
        .reply(200, { items: [], nextCursor: 'c1', moreData: false });

      const response = await client.signals.sync({ sink });

      expect(response.items).toEqual([]);
      expect(response.moreData).toBe(false);
    });
  });

  describe('sinks', () => {
    test('create', async () => {
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/sinks\/?$/, { items: [createBody] })
        .once()
        .reply(200, { items: [mockSink] });

      const sinks = await client.signals.sinks.create([createBody]);

      expect(sinks).toEqual([mockSink]);
    });

    test('list', async () => {
      nock(mockBaseUrl)
        .get(/\/processes\/signals\/sinks\/?$/)
        .query({ limit: '10', cursor: 'abc' })
        .once()
        .reply(200, { items: [mockSink], nextCursor: 'next' });

      const response = await client.signals.sinks.list({
        limit: 10,
        cursor: 'abc',
      });

      expect(response.items).toEqual([mockSink]);
      expect(response.nextCursor).toBe('next');
    });

    test('retrieve, including the current user sink', async () => {
      const ids = [
        { type: 'email' as const, externalId: 'ops-team' },
        { type: 'current_user' as const, externalId: 'me' },
      ];
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/sinks\/byids$/, {
          items: ids,
          ignoreUnknownIds: true,
        })
        .once()
        .reply(200, { items: [mockSink] });

      const sinks = await client.signals.sinks.retrieve(ids, {
        ignoreUnknownIds: true,
      });

      expect(sinks).toEqual([mockSink]);
    });

    test('update', async () => {
      const changes = [
        {
          type: 'email' as const,
          externalId: 'ops-team',
          update: { emailAddress: { set: 'new-ops@example.com' } },
        },
      ];
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/sinks\/update$/, { items: changes })
        .once()
        .reply(200, {
          items: [{ ...mockSink, emailAddress: 'new-ops@example.com' }],
        });

      const sinks = await client.signals.sinks.update(changes);

      expect(sinks[0]).toHaveProperty('emailAddress', 'new-ops@example.com');
    });

    test('delete', async () => {
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/sinks\/delete$/, {
          items: [{ type: 'email', externalId: 'ops-team' }],
          ignoreUnknownIds: true,
        })
        .once()
        .reply(200, {});

      await client.signals.sinks.delete(
        [{ type: 'email', externalId: 'ops-team' }],
        { ignoreUnknownIds: true }
      );
    });

    test.each([
      {
        name: 'create',
        path: /\/processes\/signals\/sinks\/?$/,
        makeItem: (i: number) => ({ ...createBody, externalId: `sink-${i}` }),
        call: (items: SignalSinkCreate[]) => client.signals.sinks.create(items),
      },
      {
        name: 'retrieve',
        path: /\/processes\/signals\/sinks\/byids$/,
        makeItem: (i: number) => ({ type: 'email', externalId: `sink-${i}` }),
        call: (items: { type: 'email'; externalId: string }[]) =>
          client.signals.sinks.retrieve(items),
      },
      {
        name: 'delete',
        path: /\/processes\/signals\/sinks\/delete$/,
        makeItem: (i: number) => ({ type: 'email', externalId: `sink-${i}` }),
        call: (items: { type: 'email'; externalId: string }[]) =>
          client.signals.sinks.delete(items),
      },
    ])(
      '$name sends at most 100 items per request',
      async ({ path, makeItem, call }) => {
        const items = Array.from({ length: 101 }, (_, i) => makeItem(i));
        const firstChunk = nock(mockBaseUrl)
          .post(path, (body) => body.items.length === 100)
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

    test('delete without IDs sends no request', async () => {
      expect(await client.signals.sinks.delete([])).toEqual({});
    });
  });

  describe('subscriptions', () => {
    test('create', async () => {
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/subscriptions\/?$/, {
          items: [subscriptionBody],
        })
        .once()
        .reply(200, { items: [mockSubscription] });

      const subscriptions = await client.signals.subscriptions.create([
        subscriptionBody,
      ]);

      expect(subscriptions).toEqual([mockSubscription]);
    });

    test('filter posts the filter, limit and cursor in the body', async () => {
      const query = {
        filter: {
          topic: 'cognite_integrations' as const,
          sink: { type: 'email' as const, externalId: 'ops-team' },
          metadata: { taskName: { isNull: true } },
        },
        limit: 10,
        cursor: 'abc',
      };
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/subscriptions\/list$/, query)
        .once()
        .reply(200, { items: [mockSubscription], nextCursor: 'next' });

      const response = await client.signals.subscriptions.filter(query);

      expect(response.items).toEqual([mockSubscription]);
      expect(response.nextCursor).toBe('next');
    });

    test('filter without a query posts an empty body', async () => {
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/subscriptions\/list$/, {})
        .once()
        .reply(200, { items: [mockSubscription] });

      const response = await client.signals.subscriptions.filter();

      expect(response.items).toEqual([mockSubscription]);
    });

    test('update', async () => {
      const changes = [
        {
          externalId: 'ops-extractor-errors',
          update: { filter: { set: { severity: 'warning' as const } } },
        },
      ];
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/subscriptions\/update$/, {
          items: changes,
        })
        .once()
        .reply(200, { items: [mockSubscription] });

      const subscriptions = await client.signals.subscriptions.update(changes);

      expect(subscriptions).toEqual([mockSubscription]);
    });

    test('delete', async () => {
      nock(mockBaseUrl)
        .post(/\/processes\/signals\/subscriptions\/delete$/, {
          items: [{ externalId: 'ops-extractor-errors' }],
          ignoreUnknownIds: true,
        })
        .once()
        .reply(200, {});

      await client.signals.subscriptions.delete(
        [{ externalId: 'ops-extractor-errors' }],
        { ignoreUnknownIds: true }
      );
    });

    test.each([
      {
        name: 'create',
        path: /\/processes\/signals\/subscriptions\/?$/,
        makeItem: (i: number) => ({
          ...subscriptionBody,
          externalId: `subscription-${i}`,
        }),
        call: (items: SignalSubscriptionCreate[]) =>
          client.signals.subscriptions.create(items),
      },
      {
        name: 'update',
        path: /\/processes\/signals\/subscriptions\/update$/,
        makeItem: (i: number) => ({
          externalId: `subscription-${i}`,
          update: { filter: { set: { severity: 'warning' as const } } },
        }),
        call: (items: SignalSubscriptionChange[]) =>
          client.signals.subscriptions.update(items),
      },
      {
        name: 'delete',
        path: /\/processes\/signals\/subscriptions\/delete$/,
        makeItem: (i: number) => ({ externalId: `subscription-${i}` }),
        call: (items: { externalId: string }[]) =>
          client.signals.subscriptions.delete(items),
      },
    ])(
      '$name sends at most 10 items per request',
      async ({ path, makeItem, call }) => {
        const items = Array.from({ length: 11 }, (_, i) => makeItem(i));
        const firstChunk = nock(mockBaseUrl)
          .post(path, (body) => body.items.length === 10)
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
  });

  describe('topics', () => {
    test('list', async () => {
      const topic = {
        name: 'cognite_integrations',
        isGlobal: false,
        categories: ['extractor_down'],
      } satisfies SignalTopic;
      nock(mockBaseUrl)
        .get(/\/processes\/signals\/topics\/?$/)
        .once()
        .reply(200, { items: [topic] });

      const topics = await client.signals.topics.list();

      expect(topics).toEqual([topic]);
    });
  });
});
