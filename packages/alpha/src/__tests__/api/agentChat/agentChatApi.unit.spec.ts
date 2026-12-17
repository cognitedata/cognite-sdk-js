import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockBaseUrl } from '../../../../../core/src/__tests__/testUtils';
import type CogniteClientAlpha from '../../../cogniteClient';
import { setupMockableClient } from '../../testUtils';
import {
  SSE_HEADERS,
  createSseReadableStream,
  sseResponseEnvelope,
} from './test-helpers/sse-stream';

describe('client.agentChat', () => {
  let client: CogniteClientAlpha;
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    client = setupMockableClient();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('streams a turn end to end against the internal chat endpoint', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        createSseReadableStream([
          sseResponseEnvelope({ type: 'responseChunk', content: 'Hel' }),
          sseResponseEnvelope({ type: 'responseChunk', content: 'lo' }),
          sseResponseEnvelope({
            type: 'result',
            cursor: 'c1',
            messages: [
              { role: 'agent', content: { type: 'text', text: 'Hello' } },
            ],
          }),
          '[DONE]',
        ]),
        { status: 200, headers: SSE_HEADERS }
      )
    );

    const chunks: string[] = [];
    const complete = await new Promise<{ cursor: string }>(
      (resolve, reject) => {
        client.agentChat
          .sendStream({
            agentExternalId: 'my-agent',
            userMessage: { type: 'text', text: 'Hi' },
          })
          .on('messageChunk', ({ content }) => chunks.push(content))
          .on('messageComplete', resolve)
          .on('error', ({ message }) => reject(new Error(message)));
      }
    );

    expect(chunks).toEqual(['Hel', 'lo']);
    expect(complete.cursor).toBe('c1');

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(
      `${mockBaseUrl}/api/v1/projects/unit-test/ai/internal/agents/chat`
    );
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({
      'cdf-version': '20230101-alpha',
      'content-type': 'application/json',
    });
    expect(JSON.parse(String(init?.body))).toMatchObject({
      agentExternalId: 'my-agent',
      stream: true,
    });
  });

  it('emits an error for a non-2xx response', async () => {
    fetchMock.mockResolvedValue(new Response('forbidden', { status: 403 }));

    const message = await new Promise<string>((resolve) => {
      client.agentChat
        .sendStream({
          agentExternalId: 'my-agent',
          userMessage: { type: 'text', text: 'Hi' },
        })
        .on('error', (e) => resolve(e.message));
    });

    expect(message).toContain('forbidden');
  });
});
