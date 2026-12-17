import { describe, expect, it, vi } from 'vitest';

import type { AgentResponseMessage } from '../../../api/agents/chat/dto/messages';

import {
  DEFAULT_MAX_USER_SESSION_ROUNDS,
  type RunHeadlessAgentTurnSdk,
  runHeadlessAgentTurn,
} from '../../../api/agents/chat/run-headless-agent-turn';
import type {
  MessageCompletePayload,
  SendStreamInput,
} from '../../../api/agents/chat/send-stream';

type Script = (input: SendStreamInput, call: number) => Outcome;
type Outcome =
  | { type: 'complete'; payload: MessageCompletePayload }
  | { type: 'error'; message: string }
  | { type: 'aborted' };

const message = (
  text: string,
  actionIds: string[] = []
): AgentResponseMessage =>
  ({
    role: 'agent',
    content: { type: 'text', text },
    actions: actionIds.map((actionId) => ({ type: 'userSession', actionId })),
  }) as unknown as AgentResponseMessage;

const complete = (
  cursor: string,
  text: string,
  actionIds: string[] = []
): Outcome => ({
  type: 'complete',
  payload: { cursor, message: message(text, actionIds) },
});

function createSdk(script: Script) {
  const inputs: SendStreamInput[] = [];
  let nonces = 0;
  const createNonce = vi.fn(async () => `nonce-${++nonces}`);
  const revokeAll = vi.fn();
  const sdk: RunHeadlessAgentTurnSdk = {
    userSessions: {
      createScope: vi.fn(() => ({ createNonce, revokeAll })),
    },
    chat: {
      sendStream: (input) => {
        inputs.push(input);
        const outcome = script(input, inputs.length);
        const handlers: Record<string, (arg?: unknown) => void> = {};
        const emitter = {
          on: (event: string, handler: (arg?: unknown) => void) => {
            handlers[event] = handler;
            return emitter;
          },
        };
        queueMicrotask(() => {
          handlers.progress?.({ type: 'progress', content: 'Working' });
          if (outcome.type === 'complete') {
            handlers.messageComplete?.(outcome.payload);
          } else if (outcome.type === 'error') {
            handlers.error?.({ message: outcome.message, source: 'stream' });
          } else {
            handlers.aborted?.();
          }
        });
        return emitter as never;
      },
    },
  };
  return { sdk, inputs, createNonce, revokeAll };
}

const first: SendStreamInput = {
  agentExternalId: 'agent',
  retentionPolicy: 'temporary',
  userMessage: { type: 'text', text: 'hi' },
};

describe('runHeadlessAgentTurn', () => {
  it('resolves with the first message when there is nothing to confirm', async () => {
    const { sdk, inputs, createNonce } = createSdk(() =>
      complete('c1', 'done')
    );

    const result = await runHeadlessAgentTurn(sdk, first);

    expect(result.message.content.text).toBe('done');
    expect(inputs).toEqual([first]);
    expect(createNonce).not.toHaveBeenCalled();
  });

  it('answers each userSession action with its own nonce and continues from the cursor', async () => {
    const { sdk, inputs } = createSdk((_, call) =>
      call === 1 ? complete('c1', '', ['a', 'b']) : complete('c2', 'answer')
    );

    const result = await runHeadlessAgentTurn(sdk, first);

    expect(result.message.content.text).toBe('answer');
    expect(inputs[1]).toEqual({
      agentExternalId: 'agent',
      retentionPolicy: 'temporary',
      cursor: 'c1',
      actions: [
        { type: 'userSession', actionId: 'a', nonce: 'nonce-1' },
        { type: 'userSession', actionId: 'b', nonce: 'nonce-2' },
      ],
    });
  });

  it('sends the context information again on every continuation', async () => {
    const contextInformation = {
      instanceSpaces: ['valhall'],
      timeZone: 'Europe/Oslo',
    };
    const { sdk, inputs } = createSdk((_, call) =>
      call < 3 ? complete(`c${call}`, '', ['a']) : complete('c3', 'answer')
    );

    await runHeadlessAgentTurn(sdk, { ...first, contextInformation });

    expect(inputs.map((input) => input.contextInformation)).toEqual([
      contextInformation,
      contextInformation,
      contextInformation,
    ]);
  });

  it('gives up after the round limit and returns the last message', async () => {
    const { sdk, inputs } = createSdk(() => complete('c', '', ['a']));

    const result = await runHeadlessAgentTurn(sdk, first, {
      maxUserSessionRounds: 2,
    });

    expect(inputs).toHaveLength(3);
    expect(result.message.actions).toHaveLength(1);
  });

  it('defaults the round limit', async () => {
    const { sdk, inputs } = createSdk(() => complete('c', '', ['a']));

    await runHeadlessAgentTurn(sdk, first);

    expect(inputs).toHaveLength(DEFAULT_MAX_USER_SESSION_ROUNDS + 1);
  });

  it('forwards progress of every round', async () => {
    const { sdk } = createSdk((_, call) =>
      call === 1 ? complete('c1', '', ['a']) : complete('c2', 'x')
    );
    const onProgress = vi.fn();

    await runHeadlessAgentTurn(sdk, first, { onProgress });

    expect(onProgress).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['succeeds', complete('c', 'ok'), undefined],
    ['fails', { type: 'error', message: 'boom' } as Outcome, 'boom'],
    ['is aborted', { type: 'aborted' } as Outcome, 'The turn was aborted'],
  ])('revokes the sessions when the turn %s', async (_, outcome, error) => {
    const { sdk, revokeAll } = createSdk(() => outcome);

    const run = runHeadlessAgentTurn(sdk, first);

    if (error === undefined) await run;
    else await expect(run).rejects.toThrow(error);
    expect(revokeAll).toHaveBeenCalledTimes(1);
  });

  it('reports session creation errors back as the nonce so the agent can continue without the sandbox', async () => {
    const { sdk, inputs, createNonce, revokeAll } = createSdk((_, call) =>
      call === 1 ? complete('c1', '', ['a', 'b']) : complete('c2', 'fallback')
    );
    createNonce.mockRejectedValueOnce(new Error('Forbidden'));

    const result = await runHeadlessAgentTurn(sdk, first);

    expect(result.message.content.text).toBe('fallback');
    expect(inputs[1]?.actions).toEqual([
      { type: 'userSession', actionId: 'a', nonce: 'Error: Forbidden' },
      { type: 'userSession', actionId: 'b', nonce: 'nonce-1' },
    ]);
    expect(revokeAll).toHaveBeenCalledTimes(1);
  });

  it('aborts without continuing when aborted while creating a session nonce', async () => {
    const controller = new AbortController();
    const { sdk, inputs, createNonce, revokeAll } = createSdk((_, call) =>
      call === 1 ? complete('c1', '', ['a']) : complete('c2', 'answer')
    );
    createNonce.mockImplementationOnce(async () => {
      controller.abort();
      throw new Error('aborted');
    });

    await expect(
      runHeadlessAgentTurn(sdk, first, { signal: controller.signal })
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(inputs).toHaveLength(1);
    expect(revokeAll).toHaveBeenCalledTimes(1);
  });

  it('does not start when already aborted', async () => {
    const { sdk, inputs } = createSdk(() => complete('c', 'x'));

    await expect(
      runHeadlessAgentTurn(sdk, first, { signal: AbortSignal.abort() })
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(inputs).toHaveLength(0);
  });

  it('gives each turn its own session scope', async () => {
    const { sdk } = createSdk(() => complete('c', 'x'));

    await Promise.all([
      runHeadlessAgentTurn(sdk, first),
      runHeadlessAgentTurn(sdk, first),
    ]);

    expect(sdk.userSessions.createScope).toHaveBeenCalledTimes(2);
  });
});
