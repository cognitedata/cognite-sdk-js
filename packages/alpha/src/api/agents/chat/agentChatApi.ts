import type { CogniteClient } from '@cognite/sdk';
import {
  type RunHeadlessAgentTurnOptions,
  runHeadlessAgentTurn,
} from './run-headless-agent-turn';
import {
  type MessageCompletePayload,
  type SendStreamEmitter,
  type SendStreamInput,
  type SendStreamOptions,
  sendStream,
} from './send-stream';
import { UserSessionsApi } from './user-sessions-api';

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

  /**
   * Runs one non-interactive turn to completion and resolves with the final message.
   * Answers sandbox (`userSession`) actions with short-lived user sessions, which are
   * revoked when the turn ends. Offer no client tools: other actions are left unanswered.
   */
  public runHeadlessTurn = (
    input: SendStreamInput,
    options: RunHeadlessAgentTurnOptions = {}
  ): Promise<MessageCompletePayload> =>
    runHeadlessAgentTurn(
      {
        chat: { sendStream: this.sendStream },
        userSessions: UserSessionsApi(this.client),
      },
      input,
      options
    );
}
