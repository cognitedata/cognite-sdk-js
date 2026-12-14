// Copyright 2026 Cognite AS

import nock from 'nock';
import { beforeEach, describe, expect, test } from 'vitest';
import { mockBaseUrl } from '../../../../core/src/__tests__/testUtils';
import type {
  SignalEmailSink,
  SignalSinkCreate,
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

  beforeEach(() => {
    client = setupMockableClient();
    nock.cleanAll();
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
