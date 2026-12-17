import type { CogniteClient } from '@cognite/sdk';

import type { AgentResponseMessage } from './dto/messages';
import type {
  AgentChatRequest,
  AgentProgressResponse,
  AgentSessionContextDTO,
  ClientToolDefinition,
  RetentionPolicy,
} from './dto/session';

import type { StreamErrorSource } from './agent-stream-session';
import {
  type AgentActionInput,
  buildRequestMessages,
} from './build-request-messages';
import { mapResultEventDTO } from './map-result-event-dto';
import { streamAgentChat } from './stream-agent-chat';

export type SendStreamInput = {
  agentExternalId: string;
  /** Text message from the user. Omit for pure action-continuation turns. */
  userMessage?: { type: 'text'; text: string };
  /** Action responses from the previous turn (tool confirmations, results, etc.). */
  actions?: AgentActionInput[];
  /** Client-side tool definitions exposed to the agent. */
  clientTools?: readonly ClientToolDefinition[];
  /** Optional context anchoring the agent's scope (data models, timezone, etc.). */
  contextInformation?: AgentSessionContextDTO;
  /** Cursor from the previous turn to continue a multi-turn conversation. */
  cursor?: string;
  /** Conversation storage policy. Omitted from the wire body when absent. */
  retentionPolicy?: RetentionPolicy;
};

export type MessageCompletePayload = {
  cursor: string;
  message: AgentResponseMessage;
};

export type SendStreamEventMap = {
  /**
   * Cog-AI `progress`: user-facing status (e.g. "Thinking"), never answer text.
   * Kept distinct from `messageChunk` so status cannot land on the response path.
   */
  progress: (event: AgentProgressResponse) => void;
  /**
   * Cog-AI `responseChunk`: streamed text deltas (intro narration and/or the
   * assistant answer). Not thinking-status rows.
   */
  messageChunk: (event: { type: 'messageChunk'; content: string }) => void;
  newConversation: (event: { cursor: string }) => void;
  /**
   * Emitted once per successful backend `result`, carrying the complete message
   * for the round (including all 0..N actions) and the result cursor.
   */
  messageComplete: (event: MessageCompletePayload) => void;
  error: (err: { message: string; source: StreamErrorSource }) => void;
  aborted: () => void;
};

export interface SendStreamEmitter {
  on<K extends keyof SendStreamEventMap>(
    event: K,
    handler: SendStreamEventMap[K]
  ): SendStreamEmitter;
}

export type SendStreamOptions = {
  signal?: AbortSignal;
  /** Injected `streamAgentChat` implementation — useful for testing. */
  streamAgentChat?: typeof streamAgentChat;
  /** Optional telemetry sink for observability events. */
  telemetry?: {
    track: (event: string, props?: Record<string, unknown>) => void;
  };
  /** Optional logger for fatal errors. */
  logger?: { error: (...args: unknown[]) => void };
};

/**
 * High-level streaming API that assembles the HTTP request from a domain-
 * shaped input and maps low-level session callbacks to typed domain events.
 *
 * Returns an event emitter **synchronously** — attach `.on()` handlers before
 * the underlying SSE connection opens.
 *
 * @example
 * ```ts
 * const emitter = sendStream(sdk, {
 *   agentExternalId: 'my-agent',
 *   userMessage: { type: 'text', text: 'Hello!' },
 * });
 *
 * emitter
 *   .on('progress', ({ content }) => setThinking(content))
 *   .on('messageChunk', ({ content }) => appendText(content))
 *   .on('newConversation', ({ cursor }) => saveCursor(cursor))
 *   .on('messageComplete', ({ cursor, message }) => finalise(cursor, message))
 *   .on('error', ({ message }) => showError(message))
 *   .on('aborted', () => showCancelled());
 * ```
 */
export function sendStream(
  sdk: CogniteClient,
  input: SendStreamInput,
  options: SendStreamOptions = {}
): SendStreamEmitter {
  const {
    signal,
    streamAgentChat: streamAgentChatFn = streamAgentChat,
    telemetry,
    logger,
  } = options;

  type EventHandler = SendStreamEventMap[keyof SendStreamEventMap];

  const handlers = new Map<keyof SendStreamEventMap, Set<EventHandler>>();

  function emit<K extends keyof SendStreamEventMap>(
    event: K,
    ...args: Parameters<SendStreamEventMap[K]>
  ): void {
    // Iterate a snapshot so handlers can't modify the handlers map while iterating.
    for (const handler of [...(handlers.get(event) ?? [])]) {
      try {
        Reflect.apply(handler, undefined, args);
      } catch (err) {
        logger?.error('[sendStream] handler error:', err);
      }
    }
  }

  const emitter: SendStreamEmitter = {
    on<K extends keyof SendStreamEventMap>(
      event: K,
      handler: SendStreamEventMap[K]
    ) {
      const set = handlers.get(event) ?? new Set<EventHandler>();
      set.add(handler);
      handlers.set(event, set);
      return emitter;
    },
  };

  // Defer session subscription to the next microtask so callers can attach
  // `.on()` handlers synchronously before any events fire.
  void Promise.resolve().then(() => {
    if (signal?.aborted) {
      emit('aborted');
      return;
    }

    try {
      const messages = buildRequestMessages({
        userMessage: input.userMessage,
        actions: input.actions,
      });

      const request: AgentChatRequest = {
        agentExternalId: input.agentExternalId,
        messages,
        ...(input.cursor !== undefined && { cursor: input.cursor }),
        ...(input.clientTools !== undefined && {
          actions: input.clientTools,
        }),
        ...(input.contextInformation !== undefined && {
          contextInformation: input.contextInformation,
        }),
        ...(input.retentionPolicy !== undefined && {
          retentionPolicy: input.retentionPolicy,
        }),
      };

      const hadCursor = input.cursor !== undefined;

      const session = streamAgentChatFn(sdk, request, { signal });

      let settled = false;
      const settle = (): void => {
        settled = true;
        signal?.removeEventListener('abort', onAbort);
      };

      const onAbort = (): void => {
        if (settled) return;
        settle();
        emit('aborted');
      };

      if (signal !== undefined) {
        signal.addEventListener('abort', onAbort, { once: true });
      }

      session
        .on('status', (response) => {
          emit('progress', response);
        })
        .on('responseChunk', (content) => {
          emit('messageChunk', { type: 'messageChunk', content });
        })
        .on('result', (result) => {
          if (settled || signal?.aborted) return;

          settle();
          const mapped = mapResultEventDTO(result, { hadCursor });

          if (mapped.newConversation) {
            emit('newConversation', { cursor: mapped.cursor });
          }
          emit('messageComplete', {
            cursor: mapped.cursor,
            message: mapped.message,
          });

          telemetry?.track('atlas-ai.stream.complete', {
            agentExternalId: input.agentExternalId,
            cursor: mapped.cursor,
          });
        })
        .on('error', (message, source) => {
          if (settled || signal?.aborted) return;
          settle();
          emit('error', { message, source });
          telemetry?.track('atlas-ai.stream.error', {
            agentExternalId: input.agentExternalId,
            message,
          });
        });

      session.stream();
      // A stream that closes without a result never reaches the `error`
      // callback; finalMessage() rejects instead.
      void session.finalMessage().catch((err: unknown) => {
        if (settled || signal?.aborted) return;
        settle();
        emit('error', {
          message: err instanceof Error ? err.message : String(err),
          source: 'transport',
        });
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unknown error in sendStream';
      logger?.error('[sendStream] fatal error:', err);
      emit('error', { message, source: 'transport' });
    }
  });

  return emitter;
}
