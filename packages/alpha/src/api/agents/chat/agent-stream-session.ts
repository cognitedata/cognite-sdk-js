import type { AgentProgressResponse, AgentResultResponse } from './dto/session';
import { isAgentErrorPayload, isAgentStreamResponse } from './dto/session';

/** Minimum interface required of an SSE source. */
export interface SseSource {
  onmessage: ((e: { data: string }) => void) | null;
  onerror: ((e: { data: string }) => void) | null;
  onabort: ((e: { data: string }) => void) | null;
  onreadystatechange: ((e: { readyState: number }) => void) | null;
  close(): void;
}

/** readyState value used by sse.js when the connection is fully closed. */
export const SSE_READY_STATE_CLOSED = 2;

export type StreamErrorSource = 'server' | 'transport';

export interface AgentStreamCallbacks {
  /** Fires for Cog-AI `responseChunk` answer text. */
  responseChunk?: (content: string) => void;
  /** Fires only for `progress` events (status/intermediate updates), with the full response. */
  status?: (response: AgentProgressResponse) => void;
  result?: (result: AgentResultResponse) => void;
  /** Fires on structured backend errors and transport-level errors. */
  error?: (message: string, source: StreamErrorSource) => void;
}

export interface AgentStreamSession {
  on<K extends keyof AgentStreamCallbacks>(
    event: K,
    cb: NonNullable<AgentStreamCallbacks[K]>
  ): AgentStreamSession;
  /**
   * Opens the SSE connection and begins dispatching events.
   * If the abort signal is already triggered when this is called,
   * the connection is not opened and `finalMessage()` resolves immediately
   * with the cancelled result.
   */
  stream(): void;
  /**
   * Resolves with the agent result once the stream completes.
   * - If aborted: resolves with a fixed "cancelled" result.
   * - If stream ends without a result event: rejects.
   * - If a structured or parse error occurred: rejects with that error message.
   */
  finalMessage(): Promise<AgentResultResponse>;
}

function parseServerErrorMessage(data: string): string | undefined {
  try {
    const parsed: unknown = JSON.parse(data);
    return isAgentErrorPayload(parsed) ? parsed.error.message : undefined;
  } catch {
    return undefined;
  }
}

const CANCELLED_RESULT: AgentResultResponse = {
  type: 'result',
  cursor: '',
  messages: [
    {
      role: 'agent',
      content: {
        type: 'text',
        text: 'The request was cancelled by the user.',
      },
    },
  ],
};

/**
 * Creates a low-level SSE session that parses agent stream events and
 * dispatches them to typed callbacks.
 *
 * @param options.createSource - Factory called by `stream()` to open the connection.
 *   Not called when the signal is already aborted.
 * @param options.signal - Optional AbortSignal. Abort before or during streaming
 *   causes `finalMessage()` to resolve with the cancelled result.
 */
export function createAgentStreamSession(options: {
  createSource: () => SseSource;
  signal?: AbortSignal;
}): AgentStreamSession {
  const { createSource, signal } = options;

  let callbacks: AgentStreamCallbacks = {};
  let finalResult: AgentResultResponse | undefined;
  let source: SseSource | undefined;
  let started = false;
  let abortHandler: (() => void) | undefined;

  let resolveEnd!: () => void;
  let rejectEnd!: (err: Error) => void;
  const endPromise = new Promise<void>((res, rej) => {
    resolveEnd = res;
    rejectEnd = rej;
  });
  // Prevent unhandled-rejection noise; callers consume via finalMessage().
  endPromise.catch(() => {});

  function clearSourceHandlers(): void {
    if (!source) return;
    source.onmessage = null;
    source.onerror = null;
    source.onabort = null;
    source.onreadystatechange = null;
  }

  function terminateOk(): void {
    clearSourceHandlers();
    callbacks = {};
    source?.close();
    if (abortHandler) {
      signal?.removeEventListener('abort', abortHandler);
      abortHandler = undefined;
    }
    resolveEnd();
  }

  function terminateErr(error: Error): void {
    clearSourceHandlers();
    callbacks = {};
    source?.close();
    if (abortHandler) {
      signal?.removeEventListener('abort', abortHandler);
      abortHandler = undefined;
    }
    rejectEnd(error);
  }

  function setCallback<K extends keyof AgentStreamCallbacks>(
    event: K,
    cb: NonNullable<AgentStreamCallbacks[K]>
  ): void {
    if (callbacks[event] !== undefined) {
      throw new Error(`Handler for '${event}' is already registered`);
    }
    callbacks[event] = cb;
  }

  const session: AgentStreamSession = {
    on(event, cb) {
      setCallback(event, cb);
      return session;
    },

    stream() {
      if (started) {
        throw new Error('Stream already started');
      }
      started = true;

      if (signal?.aborted) {
        resolveEnd();
        return;
      }

      source = createSource();

      source.onmessage = (e: { data: string }) => {
        if (signal?.aborted) return;

        if (e.data === '[DONE]') {
          terminateOk();
          return;
        }

        let parsed: unknown;
        try {
          parsed = JSON.parse(e.data);
        } catch (err) {
          const detail = err instanceof Error ? err.message : String(err);
          const msg = `Failed to parse stream message. Details: ${detail}. Data: ${e.data}`;
          callbacks.error?.(msg, 'transport');
          terminateErr(new Error(msg));
          return;
        }

        if (isAgentErrorPayload(parsed)) {
          const msg = parsed.error.message;
          callbacks.error?.(msg, 'server');
          terminateErr(new Error(msg));
          return;
        }

        if (!isAgentStreamResponse(parsed)) {
          const msg = `Unexpected stream message shape: ${JSON.stringify(parsed)}`;
          callbacks.error?.(msg, 'transport');
          terminateErr(new Error(msg));
          return;
        }

        const { response } = parsed;

        switch (response.type) {
          case 'progress':
            callbacks.status?.(response);
            break;
          case 'responseChunk':
            callbacks.responseChunk?.(response.content);
            break;
          case 'result':
            finalResult = response;
            callbacks.result?.(response);
            break;
          default:
            // Unknown event types are silently ignored; forward-compatible.
            break;
        }
      };

      source.onerror = (e: { data: string }) => {
        if (signal?.aborted) return;
        const serverMessage = parseServerErrorMessage(e.data);
        if (serverMessage !== undefined) {
          callbacks.error?.(serverMessage, 'server');
          terminateErr(new Error(serverMessage));
          return;
        }
        const msg = `Agent stream error: ${e.data}`;
        callbacks.error?.(msg, 'transport');
        terminateErr(new Error(msg));
      };

      source.onabort = (_e: { data: string }) => {
        terminateOk();
      };

      source.onreadystatechange = (e: { readyState: number }) => {
        if (e.readyState === SSE_READY_STATE_CLOSED) {
          terminateOk();
        }
      };

      abortHandler = () => {
        clearSourceHandlers();
        callbacks = {};
        source?.close();
        abortHandler = undefined;
        resolveEnd();
      };
      signal?.addEventListener('abort', abortHandler);
    },

    async finalMessage() {
      await endPromise;

      if (signal?.aborted) {
        return CANCELLED_RESULT;
      }

      if (!finalResult) {
        throw new Error('Stream ended without producing a result message');
      }

      return finalResult;
    },
  };

  return session;
}
