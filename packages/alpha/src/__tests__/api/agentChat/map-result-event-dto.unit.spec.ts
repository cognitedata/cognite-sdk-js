import { describe, expect, it } from 'vitest';

import type { AgentResultResponse } from '../../../api/agents/chat/dto/session';

import { mapResultEventDTO } from '../../../api/agents/chat/map-result-event-dto';

const baseMessage = (): AgentResultResponse['messages'][number] => ({
  role: 'agent',
  content: { type: 'text', text: 'Hello' },
});

describe(mapResultEventDTO, () => {
  it('sets newConversation=true when hadCursor is false', () => {
    const message = baseMessage();
    const result = mapResultEventDTO(
      { type: 'result', cursor: 'c1', messages: [message] },
      { hadCursor: false }
    );
    expect(result.newConversation).toBe(true);
  });

  it('sets newConversation=false when hadCursor is true', () => {
    const message = baseMessage();
    const result = mapResultEventDTO(
      { type: 'result', cursor: 'c1', messages: [message] },
      { hadCursor: true }
    );
    expect(result.newConversation).toBe(false);
  });

  it('passes through the cursor from the DTO', () => {
    const message = baseMessage();
    const result = mapResultEventDTO(
      { type: 'result', cursor: 'cursor-xyz', messages: [message] },
      { hadCursor: false }
    );
    expect(result.cursor).toBe('cursor-xyz');
  });

  it('maps the single result message', () => {
    const message = baseMessage();
    const result = mapResultEventDTO(
      { type: 'result', cursor: 'c1', messages: [message] },
      { hadCursor: false }
    );
    expect(result.message).toEqual(message);
  });
});
