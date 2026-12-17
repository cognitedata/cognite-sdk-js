import type { CogniteClient } from '@cognite/sdk';

/**
 * Groups the user sessions created for one turn, so that finishing the turn revokes only its own sessions.
 * Create one scope per turn: concurrent turns on the same SDK must not share one.
 */
export interface UserSessionScope {
  /**
   * Creates a token-exchange user session and returns its nonce.
   * Use the nonce to answer a `userSession` agent action.
   * The session is tracked until {@link UserSessionScope.revokeAll} is called.
   * Rejects when {@link UserSessionScope.revokeAll} was called while the session was being created, and revokes that session.
   */
  createNonce(): Promise<string>;
  /**
   * Revokes every session created by {@link UserSessionScope.createNonce} since the last call.
   * Revocation is best-effort: failures are ignored.
   */
  revokeAll(): void;
}

export interface UserSessionsApiClient {
  /** Creates a scope with its own set of sessions. */
  createScope(): UserSessionScope;
}

/**
 * Creates an API client for the short-lived user sessions behind `userSession` agent actions.
 *
 * @param sdk - Authenticated Cognite client.
 */
export function UserSessionsApi(sdk: CogniteClient): UserSessionsApiClient {
  const revoke = (id: number): void => {
    sdk.sessions.revoke([{ id }]).catch(() => undefined);
  };

  const createScope = (): UserSessionScope => {
    let sessionIds: number[] = [];
    /** Bumped by every revokeAll, so a creation that started before it can tell it was overtaken. */
    let generation = 0;

    const createNonce = async (): Promise<string> => {
      const startedIn = generation;
      const [session] = await sdk.sessions.create([{ tokenExchange: true }]);
      if (session === undefined) {
        throw new Error('Failed to create user session');
      }
      if (startedIn !== generation) {
        // The turn ended while the session was being created, so nobody will revoke it later.
        revoke(session.id);
        throw new Error('User session was revoked before it was created');
      }
      sessionIds.push(session.id);
      return session.nonce;
    };

    const revokeAll = (): void => {
      const ids = sessionIds;
      sessionIds = [];
      generation += 1;
      ids.forEach(revoke);
    };

    return { createNonce, revokeAll };
  };

  return { createScope };
}
