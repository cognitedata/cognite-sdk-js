import { describe, expect, it } from 'vitest';

import {
  type AgentActionInput,
  buildRequestMessages,
} from '../../../api/agents/chat/build-request-messages';

const USER_CONTENT = { type: 'text' as const, text: 'Hello' };

describe(buildRequestMessages, () => {
  it('returns a single user message when only userMessage is provided', () => {
    const result = buildRequestMessages({ userMessage: USER_CONTENT });

    expect(result).toEqual([{ role: 'user', content: USER_CONTENT }]);
  });

  it('returns an empty array when neither userMessage nor actions are provided', () => {
    expect(buildRequestMessages({})).toEqual([]);
  });

  it('returns an empty array when actions is an empty array', () => {
    expect(buildRequestMessages({ actions: [] })).toEqual([]);
  });

  describe('action-only continuation (no userMessage)', () => {
    it.each<{ label: string; action: AgentActionInput; expected: unknown }>([
      {
        label: 'toolConfirmation ALLOW',
        action: { type: 'toolConfirmation', actionId: 'a1', status: 'ALLOW' },
        expected: {
          role: 'action',
          type: 'toolConfirmation',
          actionId: 'a1',
          status: 'ALLOW',
        },
      },
      {
        label: 'toolConfirmation DENY',
        action: { type: 'toolConfirmation', actionId: 'a2', status: 'DENY' },
        expected: {
          role: 'action',
          type: 'toolConfirmation',
          actionId: 'a2',
          status: 'DENY',
        },
      },
      {
        label: 'clientTool with actionId and result',
        action: { type: 'clientTool', actionId: 'c1', result: '42' },
        expected: {
          role: 'action',
          type: 'clientTool',
          actionId: 'c1',
          content: { type: 'text', text: '42' },
        },
      },
      {
        label: 'clientTool with data',
        action: {
          type: 'clientTool',
          actionId: 'c1',
          result: 'sunny',
          data: [{ type: 'client', payload: { station: 'oslo' } }],
        },
        expected: {
          role: 'action',
          type: 'clientTool',
          actionId: 'c1',
          content: { type: 'text', text: 'sunny' },
          data: [{ type: 'client', payload: { station: 'oslo' } }],
        },
      },
      {
        label: 'clientTool with actionId but no result',
        action: { type: 'clientTool', actionId: 'c2' },
        expected: {
          role: 'action',
          type: 'clientTool',
          actionId: 'c2',
          content: { type: 'text' },
        },
      },
      {
        label: 'clientTool with result but no actionId',
        action: { type: 'clientTool', result: 'ok' },
        expected: {
          role: 'action',
          type: 'clientTool',
          content: { type: 'text', text: 'ok' },
        },
      },
      {
        label: 'clientTool with neither actionId nor result',
        action: { type: 'clientTool' },
        expected: {
          role: 'action',
          type: 'clientTool',
          content: { type: 'text' },
        },
      },
      {
        label: 'userSession',
        action: { type: 'userSession', actionId: 's1', nonce: 'abc' },
        expected: {
          role: 'action',
          type: 'userSession',
          actionId: 's1',
          nonce: 'abc',
        },
      },
    ])('$label → flat role:action message', ({ action, expected }) => {
      const result = buildRequestMessages({ actions: [action] });

      expect(result).toEqual([expected]);
    });

    it('produces one role:action message per action (flat — no wrapper)', () => {
      const actions: AgentActionInput[] = [
        { type: 'toolConfirmation', actionId: 'a1', status: 'ALLOW' },
        { type: 'clientTool', actionId: 'c1', result: 'done' },
        { type: 'userSession', actionId: 's1', nonce: 'n1' },
      ];

      const result = buildRequestMessages({ actions });

      expect(result).toHaveLength(3);
      expect(result[0]).toMatchObject({
        role: 'action',
        type: 'toolConfirmation',
      });
      expect(result[1]).toMatchObject({ role: 'action', type: 'clientTool' });
      expect(result[2]).toMatchObject({ role: 'action', type: 'userSession' });
    });
  });

  it('returns user message first then one action message per action', () => {
    const result = buildRequestMessages({
      userMessage: USER_CONTENT,
      actions: [
        { type: 'toolConfirmation', actionId: 'a1', status: 'ALLOW' },
        { type: 'clientTool', result: 'ok' },
      ],
    });

    expect(result).toHaveLength(3);
    expect(result[0]).toEqual({ role: 'user', content: USER_CONTENT });
    expect(result[1]).toMatchObject({
      role: 'action',
      type: 'toolConfirmation',
    });
    expect(result[2]).toMatchObject({ role: 'action', type: 'clientTool' });
  });

  it('omits absent optional fields on clientTool (no actionId, no text)', () => {
    const [msg] = buildRequestMessages({ actions: [{ type: 'clientTool' }] });

    expect(msg).toEqual({
      role: 'action',
      type: 'clientTool',
      content: { type: 'text' },
    });
    expect(msg).not.toHaveProperty('actionId');
    expect(msg).not.toHaveProperty('content.text');
    expect(msg).not.toHaveProperty('data');
  });
});
