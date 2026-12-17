import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  AgentResultResponse,
  ToolCallProgress,
} from '../../../api/agents/chat/dto/session';

import type { SseSource } from '../../../api/agents/chat/agent-stream-session';
import {
  SSE_READY_STATE_CLOSED,
  createAgentStreamSession,
} from '../../../api/agents/chat/agent-stream-session';

function makeFakeSource(): SseSource {
  return {
    onmessage: null,
    onerror: null,
    onabort: null,
    onreadystatechange: null,
    close: vi.fn(),
  };
}

function makeResultEvent(result: AgentResultResponse): { data: string } {
  return { data: JSON.stringify({ response: result }) };
}

function makeProgressEvent(
  content: string,
  toolCall?: ToolCallProgress | null
): { data: string } {
  return {
    data: JSON.stringify({
      response: { type: 'progress', content, toolCall },
    }),
  };
}

function makeChunkEvent(content: string): { data: string } {
  return {
    data: JSON.stringify({ response: { type: 'responseChunk', content } }),
  };
}

const MOCK_RESULT: AgentResultResponse = {
  type: 'result',
  cursor: 'cursor-1',
  messages: [{ role: 'agent', content: { type: 'text', text: 'Done.' } }],
};

const DONE_EVENT = { data: '[DONE]' };
const CLOSED_EVENT = { readyState: SSE_READY_STATE_CLOSED };

describe(createAgentStreamSession, () => {
  let fakeSource: SseSource;
  let createSource: () => SseSource;

  beforeEach(() => {
    fakeSource = makeFakeSource();
    createSource = vi.fn((): SseSource => fakeSource);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should throw when registering a second handler for the same event', () => {
    const session = createAgentStreamSession({ createSource });
    session.on('responseChunk', vi.fn());
    expect(() => session.on('responseChunk', vi.fn())).toThrow(
      "Handler for 'responseChunk' is already registered"
    );
  });

  it('should throw when stream() is called more than once', () => {
    const session = createAgentStreamSession({ createSource });
    session.stream();
    expect(() => session.stream()).toThrow('Stream already started');
  });

  it('should fire responseChunk only for responseChunk events', () => {
    const session = createAgentStreamSession({ createSource });
    const onResponseChunk = vi.fn();
    session.on('responseChunk', onResponseChunk);
    session.stream();

    fakeSource.onmessage?.(makeProgressEvent('step 1'));
    fakeSource.onmessage?.(makeChunkEvent('hello'));

    expect(onResponseChunk).toHaveBeenCalledTimes(1);
    expect(onResponseChunk).toHaveBeenCalledWith('hello');
  });

  it('should fire status only for progress events, not responseChunk events', () => {
    const session = createAgentStreamSession({ createSource });
    const onStatus = vi.fn();
    session.on('status', onStatus);
    session.stream();

    fakeSource.onmessage?.(makeProgressEvent('progress text'));
    fakeSource.onmessage?.(makeChunkEvent('chunk text'));

    expect(onStatus).toHaveBeenCalledTimes(1);
    expect(onStatus).toHaveBeenCalledWith({
      type: 'progress',
      content: 'progress text',
    });
  });

  it('should include toolCall on the status callback when the progress event carries one', () => {
    const session = createAgentStreamSession({ createSource });
    const onStatus = vi.fn();
    session.on('status', onStatus);
    session.stream();

    const toolCall = {
      toolType: 'query',
      name: 'Query',
      input: { view_external_id: 'CogniteAsset' },
    };
    fakeSource.onmessage?.(makeProgressEvent('Reading view schema', toolCall));

    expect(onStatus).toHaveBeenCalledWith({
      type: 'progress',
      content: 'Reading view schema',
      toolCall,
    });
  });

  it('should pass toolCall through as null for non-tool progress events', () => {
    const session = createAgentStreamSession({ createSource });
    const onStatus = vi.fn();
    session.on('status', onStatus);
    session.stream();

    fakeSource.onmessage?.(makeProgressEvent('thinking...', null));

    expect(onStatus).toHaveBeenCalledWith({
      type: 'progress',
      content: 'thinking...',
      toolCall: null,
    });
  });

  it('should not require a toolCall field for pre-existing progress payloads', () => {
    const session = createAgentStreamSession({ createSource });
    const onStatus = vi.fn();
    session.on('status', onStatus);
    session.stream();

    fakeSource.onmessage?.(makeProgressEvent('legacy progress'));

    expect(onStatus).toHaveBeenCalledWith({
      type: 'progress',
      content: 'legacy progress',
    });
  });

  it('should fire result callback once and resolve finalMessage with the result', async () => {
    const session = createAgentStreamSession({ createSource });
    const onResult = vi.fn();
    session.on('result', onResult);
    session.stream();

    fakeSource.onmessage?.(makeResultEvent(MOCK_RESULT));
    fakeSource.onmessage?.(DONE_EVENT);

    const final = await session.finalMessage();
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith(MOCK_RESULT);
    expect(final).toEqual(MOCK_RESULT);
  });

  // All four error paths share the same observable contract:
  // error callback fires → finalMessage rejects → source closed.
  it.each([
    {
      label: 'structured backend error',
      trigger: (src: SseSource) =>
        src.onmessage?.({
          data: JSON.stringify({ error: { message: 'Rate limit exceeded.' } }),
        }),
      expectedMessage: 'Rate limit exceeded.',
      source: 'server',
    },
    {
      // Valid JSON but missing the `response` envelope key.
      label: 'malformed message envelope',
      trigger: (src: SseSource) =>
        src.onmessage?.({ data: JSON.stringify({ somethingElse: true }) }),
      expectedMessage: 'Unexpected stream message shape:',
      source: 'transport',
    },
    {
      // Not valid JSON at all — caught before shape checking.
      label: 'JSON parse failure',
      trigger: (src: SseSource) =>
        src.onmessage?.({ data: 'not valid json {{' }),
      expectedMessage: 'Failed to parse stream message.',
      source: 'transport',
    },
    {
      label: 'HTTP error response body in wire format',
      trigger: (src: SseSource) =>
        src.onerror?.({
          data: JSON.stringify({
            error: { message: 'Run already in progress.', code: 409 },
          }),
        }),
      expectedMessage: 'Run already in progress.',
      source: 'server',
    },
    {
      label: 'source-level onerror',
      trigger: (src: SseSource) =>
        src.onerror?.({ data: 'connection refused' }),
      expectedMessage: 'Agent stream error: connection refused',
      source: 'transport',
    },
  ])(
    'should fire error callback and reject finalMessage on $label',
    async ({ trigger, expectedMessage, source }) => {
      const session = createAgentStreamSession({ createSource });
      const onError = vi.fn();
      session.on('error', onError);
      session.stream();

      trigger(fakeSource);

      await expect(session.finalMessage()).rejects.toThrow(expectedMessage);
      expect(onError.mock.calls[0]?.[0]).toEqual(
        expect.stringContaining(expectedMessage)
      );
      expect(onError.mock.calls[0]?.[1]).toBe(source);
      expect(fakeSource.close).toHaveBeenCalled();
    }
  );

  it('should ignore unknown response types and continue processing subsequent events', () => {
    const session = createAgentStreamSession({ createSource });
    const onResponseChunk = vi.fn();
    const onError = vi.fn();
    session.on('responseChunk', onResponseChunk);
    session.on('error', onError);
    session.stream();

    fakeSource.onmessage?.({
      data: JSON.stringify({ response: { type: 'future_type', data: 42 } }),
    });
    fakeSource.onmessage?.(makeChunkEvent('after unknown'));

    expect(onError).not.toHaveBeenCalled();
    expect(onResponseChunk).toHaveBeenCalledTimes(1);
    expect(onResponseChunk).toHaveBeenCalledWith('after unknown');
  });

  it('should resolve finalMessage with the result when [DONE] follows a result event', async () => {
    const session = createAgentStreamSession({ createSource });
    session.stream();
    fakeSource.onmessage?.(makeResultEvent(MOCK_RESULT));
    fakeSource.onmessage?.(DONE_EVENT);
    await expect(session.finalMessage()).resolves.toEqual(MOCK_RESULT);
  });

  it('should reject finalMessage when [DONE] arrives without a prior result event', async () => {
    const session = createAgentStreamSession({ createSource });
    session.stream();
    fakeSource.onmessage?.(DONE_EVENT);
    await expect(session.finalMessage()).rejects.toThrow(
      'Stream ended without producing a result message'
    );
  });

  it('should resolve finalMessage with cancelled text on mid-stream abort and suppress subsequent events', async () => {
    const controller = new AbortController();
    const session = createAgentStreamSession({
      createSource,
      signal: controller.signal,
    });
    const onResponseChunk = vi.fn();
    session.on('responseChunk', onResponseChunk);
    session.stream();

    controller.abort();
    fakeSource.onmessage?.(makeChunkEvent('too late'));

    const final = await session.finalMessage();
    expect(final.type).toBe('result');
    expect(final.messages[0]?.content.text).toContain('cancelled');
    expect(fakeSource.close).toHaveBeenCalled();
    expect(onResponseChunk).not.toHaveBeenCalled();
  });

  it('should not open a connection when stream() is called with an already-aborted signal', async () => {
    const controller = new AbortController();
    controller.abort();
    const session = createAgentStreamSession({
      createSource,
      signal: controller.signal,
    });

    session.stream();

    expect(createSource).not.toHaveBeenCalled();
    const final = await session.finalMessage();
    expect(final.messages[0]?.content.text).toContain('cancelled');
  });

  it('should reject finalMessage when the stream closes via readyState without producing a result', async () => {
    const session = createAgentStreamSession({ createSource });
    session.stream();
    fakeSource.onreadystatechange?.(CLOSED_EVENT);
    await expect(session.finalMessage()).rejects.toThrow(
      'Stream ended without producing a result message'
    );
  });

  // All terminal states must null out source handlers to prevent stale callbacks
  // (e.g. Firefox fires spurious XHR errors after abort).
  it.each([
    {
      label: '[DONE]',
      trigger: (src: SseSource) => {
        src.onmessage?.(makeResultEvent(MOCK_RESULT));
        src.onmessage?.(DONE_EVENT);
      },
    },
    {
      label: 'structured backend error',
      trigger: (src: SseSource) =>
        src.onmessage?.({
          data: JSON.stringify({ error: { message: 'err' } }),
        }),
    },
    {
      label: 'JSON parse error',
      trigger: (src: SseSource) => src.onmessage?.({ data: 'bad json' }),
    },
    {
      label: 'source onerror',
      trigger: (src: SseSource) => src.onerror?.({ data: 'transport error' }),
    },
    {
      label: 'source onabort',
      trigger: (src: SseSource) => src.onabort?.({ data: '' }),
    },
    {
      label: 'readyState CLOSED',
      trigger: (src: SseSource) =>
        src.onreadystatechange?.({ readyState: SSE_READY_STATE_CLOSED }),
    },
  ])(
    'should null out source handlers after terminal state: $label',
    async ({ trigger }) => {
      const localSource = makeFakeSource();
      const session = createAgentStreamSession({
        createSource: vi.fn((): SseSource => localSource),
      });
      session.on('error', vi.fn());
      session.stream();

      trigger(localSource);
      await Promise.resolve();

      expect(localSource.onmessage).toBeNull();
      expect(localSource.onerror).toBeNull();
      expect(localSource.onabort).toBeNull();
      expect(localSource.onreadystatechange).toBeNull();

      await session.finalMessage().catch(() => {});
    }
  );
});
