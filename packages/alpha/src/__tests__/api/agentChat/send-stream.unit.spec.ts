import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CogniteClient } from '@cognite/sdk';

import type { AgentResultResponse } from '../../../api/agents/chat/dto/session';

import type {
  AgentStreamCallbacks,
  AgentStreamSession,
} from '../../../api/agents/chat/agent-stream-session';
import { sendStream } from '../../../api/agents/chat/send-stream';
import type { streamAgentChat } from '../../../api/agents/chat/stream-agent-chat';

function makeSessionMock() {
  const cbs: Partial<AgentStreamCallbacks> = {};

  const session: AgentStreamSession = {
    on: vi.fn(
      <K extends keyof AgentStreamCallbacks>(
        event: K,
        cb: NonNullable<AgentStreamCallbacks[K]>
      ) => {
        cbs[event] = cb;
        return session;
      }
    ),
    stream: vi.fn(),
    // Never settles by default, so existing cases are unaffected by the
    // finalMessage() subscription in sendStream.
    finalMessage: vi.fn(() => new Promise<AgentResultResponse>(() => {})),
  };

  return {
    session,
    fire<K extends keyof AgentStreamCallbacks>(
      event: K,
      ...args: Parameters<NonNullable<AgentStreamCallbacks[K]>>
    ) {
      const handler = cbs[event];
      if (handler !== undefined) {
        Reflect.apply(handler, undefined, args);
      }
    },
  };
}

const BASIC_INPUT = {
  agentExternalId: 'my-agent',
  userMessage: { type: 'text' as const, text: 'Hello' },
} satisfies Parameters<typeof sendStream>[1];

const RESULT_MESSAGE = {
  role: 'agent' as const,
  content: { type: 'text' as const, text: 'Done' },
};

const RESULT = {
  type: 'result' as const,
  cursor: 'c1',
  messages: [RESULT_MESSAGE],
};

describe(sendStream, () => {
  let sdk: CogniteClient;
  let mockStreamAgentChat: ReturnType<typeof vi.fn<typeof streamAgentChat>>;
  let sessionMock: ReturnType<typeof makeSessionMock>;

  beforeEach(() => {
    vi.clearAllMocks();
    sdk = new CogniteClient({
      appId: 'test',
      project: 'test-project',
      baseUrl: 'https://cognite.test',
      oidcTokenProvider: async () => 'mock-token',
    });
    sessionMock = makeSessionMock();
    mockStreamAgentChat = vi.fn(() => sessionMock.session);
  });

  it('returns the emitter synchronously and defers the session open to the next microtask', async () => {
    const emitter = sendStream(sdk, BASIC_INPUT, {
      streamAgentChat: mockStreamAgentChat,
    });

    expect(emitter).toBeDefined();
    expect(mockStreamAgentChat).not.toHaveBeenCalled();

    await Promise.resolve();
    expect(mockStreamAgentChat).toHaveBeenCalledOnce();
  });

  it('passes agentExternalId and abort signal to streamAgentChat', async () => {
    const signal = new AbortController().signal;
    sendStream(sdk, BASIC_INPUT, {
      streamAgentChat: mockStreamAgentChat,
      signal,
    });
    await Promise.resolve();

    expect(mockStreamAgentChat).toHaveBeenCalledWith(
      sdk,
      expect.objectContaining({ agentExternalId: 'my-agent' }),
      { signal }
    );
  });

  it('includes actions in the request when clientTools are provided', async () => {
    const clientTools = [
      {
        type: 'clientTool' as const,
        clientTool: { name: 't', parameters: {} },
      },
    ];

    sendStream(
      sdk,
      { ...BASIC_INPUT, clientTools },
      {
        streamAgentChat: mockStreamAgentChat,
      }
    );
    await Promise.resolve();

    expect(mockStreamAgentChat).toHaveBeenCalledWith(
      sdk,
      expect.objectContaining({ actions: clientTools }),
      expect.objectContaining({})
    );
  });

  it('omits actions from the request when clientTools are absent', async () => {
    sendStream(sdk, BASIC_INPUT, { streamAgentChat: mockStreamAgentChat });
    await Promise.resolve();

    expect(mockStreamAgentChat).toHaveBeenCalledWith(
      sdk,
      expect.not.objectContaining({
        actions: expect.anything(),
      }),
      expect.objectContaining({})
    );
  });

  it('includes contextInformation in the request when provided', async () => {
    const contextInformation = { timeZone: 'UTC' };

    sendStream(
      sdk,
      { ...BASIC_INPUT, contextInformation },
      {
        streamAgentChat: mockStreamAgentChat,
      }
    );
    await Promise.resolve();

    expect(mockStreamAgentChat).toHaveBeenCalledWith(
      sdk,
      expect.objectContaining({ contextInformation }),
      expect.objectContaining({})
    );
  });

  it('forwards subagents in contextInformation unchanged', async () => {
    const contextInformation = {
      appContext: 'host context',
      skills: ['skill-a'],
      subagents: ['subagent-1', 'subagent-2'],
    };

    sendStream(
      sdk,
      { ...BASIC_INPUT, contextInformation },
      {
        streamAgentChat: mockStreamAgentChat,
      }
    );
    await Promise.resolve();

    expect(mockStreamAgentChat).toHaveBeenCalledWith(
      sdk,
      expect.objectContaining({ contextInformation }),
      expect.objectContaining({})
    );
  });

  it('includes retentionPolicy in the request when provided', async () => {
    sendStream(
      sdk,
      { ...BASIC_INPUT, retentionPolicy: 'persisted' },
      {
        streamAgentChat: mockStreamAgentChat,
      }
    );
    await Promise.resolve();

    expect(mockStreamAgentChat).toHaveBeenCalledWith(
      sdk,
      expect.objectContaining({ retentionPolicy: 'persisted' }),
      expect.objectContaining({})
    );
  });

  it('omits retentionPolicy from the request when absent', async () => {
    sendStream(sdk, BASIC_INPUT, { streamAgentChat: mockStreamAgentChat });
    await Promise.resolve();

    expect(mockStreamAgentChat).toHaveBeenCalledWith(
      sdk,
      expect.not.objectContaining({
        retentionPolicy: expect.anything(),
      }),
      expect.objectContaining({})
    );
  });

  it('omits contextInformation from the request when absent', async () => {
    sendStream(sdk, BASIC_INPUT, { streamAgentChat: mockStreamAgentChat });
    await Promise.resolve();

    expect(mockStreamAgentChat).toHaveBeenCalledWith(
      sdk,
      expect.not.objectContaining({
        contextInformation: expect.anything(),
      }),
      expect.objectContaining({})
    );
  });

  it('emits messageChunk on responseChunk', async () => {
    const handler = vi.fn();
    sendStream(sdk, BASIC_INPUT, { streamAgentChat: mockStreamAgentChat }).on(
      'messageChunk',
      handler
    );

    await Promise.resolve();
    sessionMock.fire('responseChunk', 'hello');

    expect(handler).toHaveBeenCalledWith({
      type: 'messageChunk',
      content: 'hello',
    });
  });

  it('emits progress on status and does not emit messageChunk', async () => {
    const onProgress = vi.fn();
    const onMessageChunk = vi.fn();
    const progress = {
      type: 'progress' as const,
      content: 'Searching knowledge graph…',
      toolCall: {
        name: 'Query knowledge graph',
        toolType: 'queryKnowledgeGraph',
        input: {},
      },
    };

    sendStream(sdk, BASIC_INPUT, { streamAgentChat: mockStreamAgentChat })
      .on('progress', onProgress)
      .on('messageChunk', onMessageChunk);

    await Promise.resolve();
    sessionMock.fire('status', progress);

    expect(onProgress).toHaveBeenCalledWith(progress);
    expect(onMessageChunk).not.toHaveBeenCalled();
  });

  it('invokes all handlers for an event even when an earlier handler throws', async () => {
    const logger = { error: vi.fn() };
    const failingHandler = vi.fn(() => {
      throw new Error('handler boom');
    });
    const succeedingHandler = vi.fn();

    sendStream(sdk, BASIC_INPUT, {
      streamAgentChat: mockStreamAgentChat,
      logger,
    })
      .on('messageChunk', failingHandler)
      .on('messageChunk', succeedingHandler);

    await Promise.resolve();
    sessionMock.fire('responseChunk', 'hello');

    expect(failingHandler).toHaveBeenCalledOnce();
    expect(succeedingHandler).toHaveBeenCalledWith({
      type: 'messageChunk',
      content: 'hello',
    });
    expect(logger.error).toHaveBeenCalledWith(
      '[sendStream] handler error:',
      expect.any(Error)
    );
  });

  it('emits newConversation on the first turn (no prior cursor)', async () => {
    const handler = vi.fn();

    sendStream(sdk, BASIC_INPUT, { streamAgentChat: mockStreamAgentChat }).on(
      'newConversation',
      handler
    );
    await Promise.resolve();
    sessionMock.fire('result', { ...RESULT, cursor: 'new' });

    expect(handler).toHaveBeenCalledWith({ cursor: 'new' });
  });

  it('does not emit newConversation on continuation turns (cursor present)', async () => {
    const handler = vi.fn();

    sendStream(
      sdk,
      { ...BASIC_INPUT, cursor: 'prev' },
      {
        streamAgentChat: mockStreamAgentChat,
      }
    ).on('newConversation', handler);
    await Promise.resolve();
    sessionMock.fire('result', RESULT);

    expect(handler).not.toHaveBeenCalled();
  });

  it('emits newConversation → messageComplete in order with actions on the message', async () => {
    const order: string[] = [];
    const onMessageComplete = vi.fn();
    const action = {
      type: 'clientTool' as const,
      id: 't1',
      clientTool: { name: 'tool' },
    };
    const message = {
      role: 'agent' as const,
      content: { type: 'text' as const, text: '' },
      actions: [action],
    };

    sendStream(sdk, BASIC_INPUT, { streamAgentChat: mockStreamAgentChat })
      .on('newConversation', () => order.push('newConversation'))
      .on('messageComplete', (event) => {
        order.push('messageComplete');
        onMessageComplete(event);
      });

    await Promise.resolve();
    sessionMock.fire('result', {
      type: 'result',
      cursor: 'c1',
      messages: [message],
    });

    expect(order).toEqual(['newConversation', 'messageComplete']);
    expect(onMessageComplete).toHaveBeenCalledWith({
      cursor: 'c1',
      message,
    });
  });

  it('emits one messageComplete with no actions for a message-only result', async () => {
    const onMessageComplete = vi.fn();

    sendStream(sdk, BASIC_INPUT, { streamAgentChat: mockStreamAgentChat }).on(
      'messageComplete',
      onMessageComplete
    );

    await Promise.resolve();
    sessionMock.fire('result', {
      type: 'result',
      cursor: 'c1',
      messages: [RESULT_MESSAGE],
    });

    expect(onMessageComplete).toHaveBeenCalledOnce();
    expect(onMessageComplete).toHaveBeenCalledWith({
      cursor: 'c1',
      message: RESULT_MESSAGE,
    });
  });

  it('ignores late result and error after the stream settles with a valid result', async () => {
    const onMessageComplete = vi.fn();
    const onError = vi.fn();
    const telemetry = { track: vi.fn() };

    sendStream(sdk, BASIC_INPUT, {
      streamAgentChat: mockStreamAgentChat,
      telemetry,
    })
      .on('messageComplete', onMessageComplete)
      .on('error', onError);

    await Promise.resolve();
    sessionMock.fire('result', { ...RESULT, cursor: 'final' });
    sessionMock.fire('result', {
      type: 'result',
      cursor: 'c2',
      messages: [],
    });
    sessionMock.fire('error', 'late fail', 'transport');

    expect(onMessageComplete).toHaveBeenCalledOnce();
    expect(onError).not.toHaveBeenCalled();
    expect(telemetry.track).toHaveBeenCalledOnce();
    expect(telemetry.track).toHaveBeenCalledWith('atlas-ai.stream.complete', {
      agentExternalId: 'my-agent',
      cursor: 'final',
    });
  });

  it('uses the backend result cursor on continuation turns', async () => {
    const onMessageComplete = vi.fn();

    sendStream(
      sdk,
      { ...BASIC_INPUT, cursor: 'request-cursor' },
      { streamAgentChat: mockStreamAgentChat }
    ).on('messageComplete', onMessageComplete);

    await Promise.resolve();
    sessionMock.fire('result', {
      type: 'result',
      cursor: 'backend-cursor',
      messages: [RESULT_MESSAGE],
    });

    expect(onMessageComplete).toHaveBeenCalledWith({
      cursor: 'backend-cursor',
      message: RESULT_MESSAGE,
    });
  });

  it('ignores late result and error after abort without completion or error telemetry', async () => {
    const controller = new AbortController();
    const onMessageComplete = vi.fn();
    const onError = vi.fn();
    const onAborted = vi.fn();
    const telemetry = { track: vi.fn() };

    sendStream(sdk, BASIC_INPUT, {
      streamAgentChat: mockStreamAgentChat,
      signal: controller.signal,
      telemetry,
    })
      .on('messageComplete', onMessageComplete)
      .on('error', onError)
      .on('aborted', onAborted);

    await Promise.resolve();
    controller.abort();
    sessionMock.fire('result', RESULT);
    sessionMock.fire('error', 'late fail', 'transport');

    expect(onAborted).toHaveBeenCalledOnce();
    expect(onMessageComplete).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(telemetry.track).not.toHaveBeenCalled();
  });

  it('emits error on session error', async () => {
    const handler = vi.fn();
    sendStream(sdk, BASIC_INPUT, { streamAgentChat: mockStreamAgentChat }).on(
      'error',
      handler
    );

    await Promise.resolve();
    sessionMock.fire('error', 'oops', 'transport');

    expect(handler).toHaveBeenCalledWith({
      message: 'oops',
      source: 'transport',
    });
  });

  it('emits error when the stream ends without a result', async () => {
    const handler = vi.fn();
    sessionMock.session.finalMessage = vi.fn(() =>
      Promise.reject(
        new Error('Stream ended without producing a result message')
      )
    );
    sendStream(sdk, BASIC_INPUT, { streamAgentChat: mockStreamAgentChat }).on(
      'error',
      handler
    );

    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(handler).toHaveBeenCalledOnce();
  });

  it('emits aborted and does not open a session when the signal is already aborted', async () => {
    const controller = new AbortController();
    const abortedHandler = vi.fn();
    controller.abort();

    sendStream(sdk, BASIC_INPUT, {
      streamAgentChat: mockStreamAgentChat,
      signal: controller.signal,
    }).on('aborted', abortedHandler);

    await Promise.resolve();

    expect(abortedHandler).toHaveBeenCalledOnce();
    expect(mockStreamAgentChat).not.toHaveBeenCalled();
  });

  it('emits aborted when the abort signal fires', async () => {
    const controller = new AbortController();
    const handler = vi.fn();

    sendStream(sdk, BASIC_INPUT, {
      streamAgentChat: mockStreamAgentChat,
      signal: controller.signal,
    }).on('aborted', handler);

    await Promise.resolve();
    controller.abort();

    expect(handler).toHaveBeenCalledOnce();
  });

  it('does not emit aborted when abort fires after result', async () => {
    const controller = new AbortController();
    const abortedHandler = vi.fn();

    sendStream(sdk, BASIC_INPUT, {
      streamAgentChat: mockStreamAgentChat,
      signal: controller.signal,
    }).on('aborted', abortedHandler);

    await Promise.resolve();
    sessionMock.fire('result', RESULT);
    controller.abort();

    expect(abortedHandler).not.toHaveBeenCalled();
  });

  it('does not emit aborted when abort fires after error', async () => {
    const controller = new AbortController();
    const abortedHandler = vi.fn();

    sendStream(sdk, BASIC_INPUT, {
      streamAgentChat: mockStreamAgentChat,
      signal: controller.signal,
    }).on('aborted', abortedHandler);

    await Promise.resolve();
    sessionMock.fire('error', 'oops', 'transport');
    controller.abort();

    expect(abortedHandler).not.toHaveBeenCalled();
  });

  it('removes the abort listener when the stream settles with result', async () => {
    const controller = new AbortController();
    const removeListener = vi.spyOn(controller.signal, 'removeEventListener');

    sendStream(sdk, BASIC_INPUT, {
      streamAgentChat: mockStreamAgentChat,
      signal: controller.signal,
    });

    await Promise.resolve();
    sessionMock.fire('result', RESULT);

    expect(removeListener).toHaveBeenCalledWith('abort', expect.any(Function));
  });

  it('tracks atlas-ai.stream.complete on result', async () => {
    const telemetry = { track: vi.fn() };
    sendStream(sdk, BASIC_INPUT, {
      streamAgentChat: mockStreamAgentChat,
      telemetry,
    });

    await Promise.resolve();
    sessionMock.fire('result', { ...RESULT, cursor: 'final' });
    expect(telemetry.track).toHaveBeenCalledWith('atlas-ai.stream.complete', {
      agentExternalId: 'my-agent',
      cursor: 'final',
    });
  });

  it('tracks atlas-ai.stream.error on error', async () => {
    const telemetry = { track: vi.fn() };
    sendStream(sdk, BASIC_INPUT, {
      streamAgentChat: mockStreamAgentChat,
      telemetry,
    });

    await Promise.resolve();
    sessionMock.fire('error', 'network fail', 'transport');
    expect(telemetry.track).toHaveBeenCalledWith('atlas-ai.stream.error', {
      agentExternalId: 'my-agent',
      message: 'network fail',
    });
  });

  it('calls logger.error and emits error on fatal throw', async () => {
    const logger = { error: vi.fn() };
    const errorHandler = vi.fn();
    const throwingImpl: typeof streamAgentChat = vi.fn(() => {
      throw new Error('boom');
    });

    sendStream(sdk, BASIC_INPUT, { streamAgentChat: throwingImpl, logger }).on(
      'error',
      errorHandler
    );
    await Promise.resolve();

    expect(logger.error).toHaveBeenCalledWith(
      '[sendStream] fatal error:',
      expect.any(Error)
    );
    expect(errorHandler).toHaveBeenCalledWith({
      message: 'boom',
      source: 'transport',
    });
  });

  it('does not throw when logger is absent and streamAgentChat throws', async () => {
    const throwingImpl: typeof streamAgentChat = vi.fn(() => {
      throw new Error('boom');
    });

    sendStream(sdk, BASIC_INPUT, { streamAgentChat: throwingImpl });

    await expect(Promise.resolve()).resolves.not.toThrow();
  });
});
