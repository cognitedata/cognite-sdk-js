import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CogniteClient } from '@cognite/sdk';

import {
  AGENT_CHAT_PATH,
  CDF_ALPHA_VERSION_20230101,
} from '../../../api/agents/chat/constants';

import type { AgentStreamSession } from '../../../api/agents/chat/agent-stream-session';
import { createAgentStreamSession } from '../../../api/agents/chat/agent-stream-session';
import { createSseSource } from '../../../api/agents/chat/create-sse-source';
import { streamAgentChat } from '../../../api/agents/chat/stream-agent-chat';

vi.mock(import('../../../api/agents/chat/create-sse-source'), () => ({
  createSseSource: vi.fn<typeof createSseSource>(),
}));

vi.mock(import('../../../api/agents/chat/agent-stream-session'), () => ({
  createAgentStreamSession: vi.fn<typeof createAgentStreamSession>(),
}));

const BASE_URL = 'https://cognite.test';
const PROJECT = 'test-project';
const EXPECTED_URL = `${BASE_URL}/api/v1/projects/${PROJECT}/ai/internal/${AGENT_CHAT_PATH}`;

describe(streamAgentChat, () => {
  let sdk: CogniteClient;

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(createSseSource).mockReturnValue({
      onmessage: null,
      onerror: null,
      onabort: null,
      onreadystatechange: null,
      close: vi.fn(),
    });

    vi.mocked(createAgentStreamSession).mockReturnValue({
      on: vi.fn(function (this: AgentStreamSession) {
        return this;
      }),
      stream: vi.fn(),
      finalMessage: vi.fn(),
    });

    sdk = new CogniteClient({
      appId: 'test',
      project: PROJECT,
      baseUrl: BASE_URL,
      oidcTokenProvider: async () => 'mock-token',
    });
  });

  it('should return an AgentStreamSession', () => {
    const request = {
      agentExternalId: 'my-agent',
      messages: [
        {
          role: 'user' as const,
          content: { type: 'text' as const, text: 'Hello' },
        },
      ],
    };

    const session = streamAgentChat(sdk, request);

    expect(createAgentStreamSession).toHaveBeenCalledOnce();
    expect(session).toBeDefined();
  });

  it('should call createSseSource with the correct URL, auth headers, and serialised payload when stream() is called', () => {
    const request = {
      agentExternalId: 'my-agent',
      messages: [
        {
          role: 'user' as const,
          content: { type: 'text' as const, text: 'Hello' },
        },
      ],
      cursor: 'prev-cursor',
    };

    // createSource is a factory; invoke it directly to trigger the call
    streamAgentChat(sdk, request);
    const { createSource } = vi.mocked(createAgentStreamSession).mock
      .calls[0][0];
    createSource();

    expect(createSseSource).toHaveBeenCalledWith(EXPECTED_URL, {
      headers: expect.objectContaining({
        'content-type': 'application/json',
        'cdf-version': CDF_ALPHA_VERSION_20230101,
      }),
      payload: JSON.stringify({ ...request, stream: true }),
    });
  });

  it('should forward the abort signal to createAgentStreamSession', () => {
    const signal = new AbortController().signal;
    const request = {
      agentExternalId: 'my-agent',
      messages: [
        {
          role: 'user' as const,
          content: { type: 'text' as const, text: 'Hi' },
        },
      ],
    };

    streamAgentChat(sdk, request, { signal });

    expect(createAgentStreamSession).toHaveBeenCalledWith(
      expect.objectContaining({ signal })
    );
  });
});
