import type { CogniteClient } from '@cognite/sdk';

import { AGENT_CHAT_PATH, CDF_ALPHA_VERSION_20230101 } from './constants';
import type { AgentChatRequest } from './dto/session';

import {
  type AgentStreamSession,
  createAgentStreamSession,
} from './agent-stream-session';
import { createSseSource } from './create-sse-source';

/**
 * Opens an SSE chat session with an Atlas AI agent.
 *
 * This is the primary entry point for streaming agent chat. It wires
 * together the Cognite SDK (for auth headers and base URL), `createSseSource`,
 * and `createAgentStreamSession` into a single call.
 *
 * The connection is not opened until you call `session.stream()`, so you can
 * attach callbacks with `.on()` first.
 *
 * @param sdk - Authenticated Cognite client. Auth headers and the cluster URL
 *   are derived from it at the moment `stream()` is called, so a refreshed
 *   token is always used.
 * @param request - The chat request payload.
 * @param options.signal - Optional `AbortSignal`. Aborting before or during
 *   streaming causes `finalMessage()` to resolve with a "cancelled" result.
 * @returns An `AgentStreamSession` ready for `.on()` and `.stream()`.
 *
 * @example
 * ```ts
 * const session = streamAgentChat(cogniteClient, {
 *   agentExternalId: 'my-agent',
 *   messages: [{ role: 'user', content: { type: 'text', text: 'Hello!' } }],
 * });
 *
 * session
 *   .on('responseChunk', (text) => appendToUI(text))
 *   .on('status', ({ content }) => setStatusBar(content))
 *   .on('error', (err) => showError(err));
 *
 * session.stream();
 *
 * const result = await session.finalMessage();
 * // Continue the conversation using result.cursor:
 * const followUp = streamAgentChat(cogniteClient, {
 *   agentExternalId: 'my-agent',
 *   messages: [{ role: 'user', content: { type: 'text', text: 'Tell me more.' } }],
 *   cursor: result.cursor,
 * });
 * ```
 */
export function streamAgentChat(
  sdk: CogniteClient,
  request: AgentChatRequest,
  options: { signal?: AbortSignal } = {}
): AgentStreamSession {
  // The chat endpoint lives under the internal AI path.
  const url = `${sdk.getBaseUrl()}/api/v1/projects/${sdk.project}/ai/internal/${AGENT_CHAT_PATH}`;

  return createAgentStreamSession({
    // createSource is a factory called lazily inside stream(). Deferring it
    // here means sdk.getDefaultRequestHeaders() is evaluated at stream() time,
    // so a token refreshed between construction and stream() is always used.
    createSource: () =>
      createSseSource(url, {
        headers: {
          ...sdk.getDefaultRequestHeaders(),
          'content-type': 'application/json',
          'cdf-version': CDF_ALPHA_VERSION_20230101,
        },
        payload: JSON.stringify({ ...request, stream: true }),
      }),
    signal: options.signal,
  });
}
