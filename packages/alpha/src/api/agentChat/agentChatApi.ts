import type { CogniteClient } from '@cognite/sdk';
import {
  type SendStreamEmitter,
  type SendStreamInput,
  type SendStreamOptions,
  sendStream,
} from './send-stream';

export type AgentChatSendStreamOptions = Omit<
  SendStreamOptions,
  'streamAgentChat'
>;

/**
 * Streaming chat with Atlas AI agents (`POST /ai/internal/agents/chat`, SSE).
 *
 * Alpha: the endpoint is internal and may change without notice.
 */
export class AgentChatAPI {
  constructor(private readonly client: CogniteClient) {}

  /**
   * Sends one chat turn and streams the agent's response.
   *
   * Returns an event emitter synchronously: attach `.on()` handlers right away,
   * the request is started on the next microtask.
   *
   * @example
   * ```ts
   * client.agentChat
   *   .sendStream({
   *     agentExternalId: 'my-agent',
   *     userMessage: { type: 'text', text: 'Hello!' },
   *   })
   *   .on('messageChunk', ({ content }) => appendText(content))
   *   .on('messageComplete', ({ cursor, message }) => finalise(cursor, message))
   *   .on('error', ({ message }) => showError(message));
   * ```
   *
   * @param input - The agent, the user message and/or action responses, and the cursor of the previous turn.
   * @param options - Abort signal, logger and telemetry.
   */
  public sendStream = (
    input: SendStreamInput,
    options: AgentChatSendStreamOptions = {}
  ): SendStreamEmitter => sendStream(this.client, input, options);
}
