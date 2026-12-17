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
});
