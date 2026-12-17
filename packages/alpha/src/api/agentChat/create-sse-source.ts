import { SSE_READY_STATE_CLOSED, type SseSource } from './agent-stream-session';

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Extracts the `data` of every complete SSE event in `buffer`.
 * Returns the data of each complete event and the unconsumed remainder.
 * Events are separated by a blank line; multiple `data:` lines of one event
 * are joined with `\n`. Comments and other fields (`event:`, `id:`) are ignored.
 */
function drainEvents(buffer: string): { events: string[]; rest: string } {
  const normalized = buffer.replace(/\r\n?/g, '\n');
  const blocks = normalized.split('\n\n');
  const rest = blocks.pop() ?? '';
  const events: string[] = [];
  for (const block of blocks) {
    const data: string[] = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('data:')) {
        const value = line.slice('data:'.length);
        data.push(value.startsWith(' ') ? value.slice(1) : value);
      }
    }
    if (data.length > 0) {
      events.push(data.join('\n'));
    }
  }
  return { events, rest };
}

/**
 * Creates an `SseSource` that POSTs to `url` with `fetch` and parses the
 * `text/event-stream` response. The request starts immediately.
 *
 * Handlers are read lazily, so they can be assigned after this returns and
 * set back to `null` to detach them. `close()` aborts the request and stops
 * all further callbacks.
 *
 * - `onmessage` fires once per SSE event with its `data`.
 * - `onerror` fires for a non-2xx response (with the response body as `data`)
 *   or a network failure.
 * - `onreadystatechange` fires with `readyState` 2 when the server ends the stream.
 *
 * @param url - Full URL to POST to (including project path).
 * @param options.headers - Request headers to include (auth, content-type, etc.).
 * @param options.payload - JSON-serialised request body.
 * @param options.fetch - Custom `fetch` implementation. Defaults to the global `fetch`.
 */
export function createSseSource(
  url: string,
  options: {
    headers?: Record<string, string>;
    payload?: string;
    fetch?: FetchLike;
  } = {}
): SseSource {
  const controller = new AbortController();
  let closed = false;

  const source: SseSource = {
    onmessage: null,
    onerror: null,
    onabort: null,
    onreadystatechange: null,
    close() {
      closed = true;
      controller.abort();
    },
  };

  const fail = (data: string): void => {
    if (closed) return;
    closed = true;
    source.onerror?.({ data });
  };

  const run = async (): Promise<void> => {
    const fetchFn: FetchLike = options.fetch ?? ((u, init) => fetch(u, init));
    const response = await fetchFn(url, {
      method: 'POST',
      headers: {
        accept: 'text/event-stream',
        ...options.headers,
      },
      body: options.payload,
      signal: controller.signal,
    });

    if (!response.ok) {
      fail((await response.text().catch(() => '')) || response.statusText);
      return;
    }
    if (!response.body) {
      fail('The response has no body to stream');
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (closed) return;
      buffer += decoder.decode(value, { stream: !done });
      const { events, rest } = drainEvents(done ? `${buffer}\n\n` : buffer);
      buffer = rest;
      for (const data of events) {
        if (closed) return;
        source.onmessage?.({ data });
      }
      if (done) break;
    }

    if (closed) return;
    closed = true;
    source.onreadystatechange?.({ readyState: SSE_READY_STATE_CLOSED });
  };

  run().catch((error: unknown) => {
    fail(error instanceof Error ? error.message : String(error));
  });

  return source;
}
