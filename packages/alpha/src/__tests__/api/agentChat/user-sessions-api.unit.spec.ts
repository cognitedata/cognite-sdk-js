import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CogniteClient } from '@cognite/sdk';

import { UserSessionsApi } from '../../../api/agents/chat/user-sessions-api';

const createSession = vi.fn();
const revokeSession = vi.fn();

const sdk = {
  sessions: { create: createSession, revoke: revokeSession },
} as unknown as CogniteClient;

describe(UserSessionsApi, () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createSession.mockResolvedValue([{ id: 42, nonce: 'nonce-1' }]);
    revokeSession.mockResolvedValue(undefined);
  });

  it('mints a token-exchange nonce', async () => {
    await expect(
      UserSessionsApi(sdk).createScope().createNonce()
    ).resolves.toBe('nonce-1');
    expect(createSession).toHaveBeenCalledWith([{ tokenExchange: true }]);
  });

  it('revokes a session created after revokeAll ran and refuses to hand out its nonce', async () => {
    let finishCreate: (value: unknown) => void = () => undefined;
    createSession.mockReturnValueOnce(
      new Promise((resolve) => {
        finishCreate = resolve;
      })
    );
    const client = UserSessionsApi(sdk).createScope();

    const pending = client.createNonce();
    client.revokeAll();
    finishCreate([{ id: 7, nonce: 'late' }]);

    await expect(pending).rejects.toThrow('revoked before it was created');
    expect(revokeSession).toHaveBeenCalledExactlyOnceWith([{ id: 7 }]);
    client.revokeAll();
    expect(revokeSession).toHaveBeenCalledTimes(1);
  });

  it('revokes each minted session exactly once', async () => {
    createSession
      .mockResolvedValueOnce([{ id: 1, nonce: 'a' }])
      .mockResolvedValueOnce([{ id: 2, nonce: 'b' }]);
    const client = UserSessionsApi(sdk).createScope();
    await client.createNonce();
    await client.createNonce();

    client.revokeAll();
    client.revokeAll();

    expect(revokeSession).toHaveBeenCalledTimes(2);
    expect(revokeSession).toHaveBeenCalledWith([{ id: 1 }]);
    expect(revokeSession).toHaveBeenCalledWith([{ id: 2 }]);
  });

  it('throws when no session is returned', async () => {
    createSession.mockResolvedValue([]);

    await expect(
      UserSessionsApi(sdk).createScope().createNonce()
    ).rejects.toThrow('Failed to create user session');
  });

  it('ignores revoke failures', async () => {
    revokeSession.mockRejectedValue(new Error('boom'));
    const client = UserSessionsApi(sdk).createScope();
    await client.createNonce();

    expect(() => client.revokeAll()).not.toThrow();
    await Promise.resolve();
  });

  it('revokes only the sessions of the scope that ended', async () => {
    createSession
      .mockResolvedValueOnce([{ id: 1, nonce: 'a' }])
      .mockResolvedValueOnce([{ id: 2, nonce: 'b' }]);
    const api = UserSessionsApi(sdk);
    const first = api.createScope();
    const second = api.createScope();
    await first.createNonce();
    await second.createNonce();

    first.revokeAll();

    expect(revokeSession).toHaveBeenCalledExactlyOnceWith([{ id: 1 }]);
    await expect(second.createNonce()).resolves.toBe('nonce-1');
  });
});
