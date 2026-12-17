import type {
  MessageCompletePayload,
  SendStreamEmitter,
  SendStreamEventMap,
  SendStreamInput,
} from './send-stream';

/** Each round ends in at most one sandbox confirmation, so this only guards against an agent that never stops asking. */
export const DEFAULT_MAX_USER_SESSION_ROUNDS = 5;

/** The part of the SDK {@link runHeadlessAgentTurn} needs. */
export type RunHeadlessAgentTurnSdk = {
  chat: {
    sendStream(
      input: SendStreamInput,
      options?: { signal?: AbortSignal }
    ): SendStreamEmitter;
  };
  userSessions: {
    createScope(): {
      createNonce(): Promise<string>;
      revokeAll(): void;
    };
  };
};

export type RunHeadlessAgentTurnOptions = {
  signal?: AbortSignal;
  /** Called with every progress event of every round. */
  onProgress?: SendStreamEventMap['progress'];
  /** Called with every streamed text delta of every round. */
  onMessageChunk?: SendStreamEventMap['messageChunk'];
  /** Rounds that may answer a `userSession` action before the turn gives up and resolves with the last message. Defaults to {@link DEFAULT_MAX_USER_SESSION_ROUNDS}. */
  maxUserSessionRounds?: number;
};

const abortError = (): DOMException =>
  new DOMException('The turn was aborted', 'AbortError');

const errorText = (error: unknown): string => {
  const message = error instanceof Error ? error.message : String(error);
  return `Error: ${message}`;
};

function runRound(
  sdk: RunHeadlessAgentTurnSdk,
  input: SendStreamInput,
  { signal, onProgress, onMessageChunk }: RunHeadlessAgentTurnOptions
): Promise<MessageCompletePayload> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    sdk.chat
      .sendStream(input, { signal })
      .on('progress', (event) => onProgress?.(event))
      .on('messageChunk', (event) => onMessageChunk?.(event))
      .on('messageComplete', resolve)
      .on('error', ({ message }) => reject(new Error(message)))
      .on('aborted', () => reject(abortError()));
  });
}

/**
 * Runs one non-interactive agent turn to completion and resolves with its final message.
 *
 * When the agent asks to run something in its sandbox it ends the round with a `userSession` action.
 * This answers each such action with a fresh user session nonce and continues the conversation, as an interactive chat does.
 * When creating a session fails (for example without `sessionsAcl:CREATE`), the error is sent back as the nonce so the agent can continue without the sandbox.
 * The nonces are revoked when the turn ends, whether it resolved, failed or was aborted.
 * Any other action (tool confirmations, client tools) is left unanswered, so offer no client tools.
 *
 * @param sdk - The SDK providing `chat` and `userSessions`.
 * @param input - The first request of the turn.
 * @param options - Cancellation, event listeners and the round limit.
 */
export async function runHeadlessAgentTurn(
  sdk: RunHeadlessAgentTurnSdk,
  input: SendStreamInput,
  options: RunHeadlessAgentTurnOptions = {}
): Promise<MessageCompletePayload> {
  const { maxUserSessionRounds = DEFAULT_MAX_USER_SESSION_ROUNDS } = options;
  const sessions = sdk.userSessions.createScope();
  try {
    let current = input;
    for (let round = 0; ; round += 1) {
      const payload = await runRound(sdk, current, options);
      const sessionActions = (payload.message.actions ?? []).filter(
        (action) => action.type === 'userSession'
      );
      if (sessionActions.length === 0 || round >= maxUserSessionRounds) {
        return payload;
      }
      const actions = await Promise.all(
        sessionActions.map(async ({ actionId }) => {
          let nonce: string;
          try {
            nonce = await sessions.createNonce();
          } catch (error) {
            nonce = errorText(error);
          }
          return {
            type: 'userSession' as const,
            actionId,
            nonce,
          };
        })
      );
      current = {
        agentExternalId: input.agentExternalId,
        ...(input.retentionPolicy !== undefined && {
          retentionPolicy: input.retentionPolicy,
        }),
        // The backend rebuilds its runtime context on every request, so the scope must be sent again.
        ...(input.contextInformation !== undefined && {
          contextInformation: input.contextInformation,
        }),
        cursor: payload.cursor,
        actions,
      };
    }
  } finally {
    sessions.revokeAll();
  }
}
