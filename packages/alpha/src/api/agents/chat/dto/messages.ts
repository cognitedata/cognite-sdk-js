import type { AgentActionResponse } from './agent-actions';
import type { ClientDataDTO, DataDTO } from './instance-data';
import type { AgentReasoning } from './reasoning';

/**
 * User message in a conversation history (text content only).
 */
export type AgentChatMessageUserRequestDTO = {
  role: 'user';
  content: {
    type: 'text';
    text: string;
  };
};

/**
 * Action-continuation message for a completed client tool call.
 * `content.text` carries the result string (if any).
 * `data` is attached to the resulting agent message's `data`, not shown to the agent.
 *
 * Mirrors `AgentChatMessageClientToolActionDTO` in `@fusion/ai-services`.
 * Keep in sync if the ai-services contract changes.
 */
export type AgentChatMessageClientToolActionDTO = {
  role: 'action';
  type: 'clientTool';
  actionId?: string;
  content: {
    type: 'text';
    text?: string;
  };
  data?: ClientDataDTO[];
};

/**
 * Action-continuation message for a tool confirmation response.
 *
 * Mirrors `AgentChatMessageToolConfirmationActionDTO` in `@fusion/ai-services`.
 * Keep in sync if the ai-services contract changes.
 */
export type AgentChatMessageToolConfirmationActionDTO = {
  role: 'action';
  type: 'toolConfirmation';
  actionId: string;
  status: 'ALLOW' | 'DENY';
};

/**
 * Action-continuation message returning a session nonce to the agent.
 *
 * Mirrors `AgentChatMessageUserSessionDTO` in `@fusion/ai-services`.
 * Keep in sync if the ai-services contract changes.
 */
export type AgentChatMessageUserSessionDTO = {
  role: 'action';
  type: 'userSession';
  actionId: string;
  nonce: string;
};

/**
 * Union of all message types that can be sent to the server in a chat request.
 * Action continuation messages each appear as their own element in `messages[]`.
 */
export type AgentRequestMessage =
  | AgentChatMessageUserRequestDTO
  | AgentChatMessageClientToolActionDTO
  | AgentChatMessageToolConfirmationActionDTO
  | AgentChatMessageUserSessionDTO;

/**
 * Assistant/agent message in a conversation, including optional data, actions, and reasoning.
 */
export type AgentResponseMessage = {
  role: 'agent';
  content: {
    type: 'text';
    text: string;
  };
  data?: DataDTO[];
  actions?: AgentActionResponse[];
  reasoning?: AgentReasoning[];
  agentExternalId?: string;
};
