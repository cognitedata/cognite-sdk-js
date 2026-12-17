import { describe, expect, it, vi } from 'vitest';
import { createSseSource } from '../../../api/agents/chat/create-sse-source';

const encoder = new TextEncoder();

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

function okResponse(chunks: string[]): Response {
  return new Response(streamOf(chunks), {
    status: 200,
    headers: { 'content-type': 'text/event-stream' },
  });
}

/** Resolves once `source` reports the stream as closed or failed. */
function settled(source: ReturnType<typeof createSseSource>) {
  return new Promise<void>((resolve) => {
    source.onreadystatechange = () => resolve();
    source.onerror = () => resolve();
  });
}

describe('createSseSource', () => {
  it('POSTs the payload with the given headers', async () => {
    const fetchFn = vi.fn(async () => okResponse([]));
    const source = createSseSource('https://cognite.test/chat', {
      headers: {
        authorization: 'Bearer t',
        'content-type': 'application/json',
      },
      payload: '{"a":1}',
      fetch: fetchFn,
    });
    await settled(source);

    expect(fetchFn).toHaveBeenCalledWith(
      'https://cognite.test/chat',
      expect.objectContaining({
        method: 'POST',
        body: '{"a":1}',
        headers: expect.objectContaining({
          accept: 'text/event-stream',
          authorization: 'Bearer t',
        }),
      })
    );
  });

  it('emits one message per event, across chunk boundaries and CRLF', async () => {
    const source = createSseSource('https://cognite.test/chat', {
      fetch: async () =>
        okResponse(['data: one\n', '\ndata: tw', 'o\r\n\r\n', ': comment\n\n']),
    });
    const messages: string[] = [];
    source.onmessage = (e) => messages.push(e.data);
    await settled(source);

    expect(messages).toEqual(['one', 'two']);
  });

  it('joins multiple data lines of one event and flushes a trailing event', async () => {
    const source = createSseSource('https://cognite.test/chat', {
      fetch: async () =>
        okResponse(['event: x\ndata: a\ndata: b\n\ndata: [DONE]']),
    });
    const messages: string[] = [];
    source.onmessage = (e) => messages.push(e.data);
    await settled(source);

    expect(messages).toEqual(['a\nb', '[DONE]']);
  });

  it('reports readyState 2 when the server ends the stream', async () => {
    const source = createSseSource('https://cognite.test/chat', {
      fetch: async () => okResponse(['data: x\n\n']),
    });
    const onState = vi.fn();
    source.onreadystatechange = onState;
    await vi.waitFor(() =>
      expect(onState).toHaveBeenCalledWith({ readyState: 2 })
    );
  });

  it('reports a non-2xx response body through onerror', async () => {
    const source = createSseSource('https://cognite.test/chat', {
      fetch: async () => new Response('{"error":"nope"}', { status: 403 }),
    });
    const onError = vi.fn();
    source.onerror = onError;
    await vi.waitFor(() =>
      expect(onError).toHaveBeenCalledWith({ data: '{"error":"nope"}' })
    );
  });

  it('reports network failures through onerror', async () => {
    const source = createSseSource('https://cognite.test/chat', {
      fetch: async () => {
        throw new Error('offline');
      },
    });
    const onError = vi.fn();
    source.onerror = onError;
    await vi.waitFor(() =>
      expect(onError).toHaveBeenCalledWith({ data: 'offline' })
    );
  });

  it('stops calling handlers after close() and aborts the request', async () => {
    let signal: AbortSignal | null | undefined;
    const source = createSseSource('https://cognite.test/chat', {
      fetch: async (_url, init) => {
        signal = init.signal;
        return okResponse(['data: x\n\n']);
      },
    });
    const onMessage = vi.fn();
    source.onmessage = onMessage;
    source.close();
    await new Promise((r) => setTimeout(r, 10));

    expect(signal?.aborted).toBe(true);
    expect(onMessage).not.toHaveBeenCalled();
  });

  it('does not call a handler that was set back to null', async () => {
    const source = createSseSource('https://cognite.test/chat', {
      fetch: async () => okResponse(['data: x\n\n']),
    });
    const onMessage = vi.fn();
    source.onmessage = onMessage;
    source.onmessage = null;
    await settled(source);

    expect(onMessage).not.toHaveBeenCalled();
  });
});
