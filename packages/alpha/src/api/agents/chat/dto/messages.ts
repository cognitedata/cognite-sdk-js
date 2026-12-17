import type { AgentActionResponse } from './agent-actions';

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
 */
export type AgentChatMessageClientToolActionDTO = {
  role: 'action';
  type: 'clientTool';
  actionId?: string;
  content: {
    type: 'text';
    text?: string;
  };
  data?: Record<string, unknown>[];
};

/**
 * Action-continuation message for a tool confirmation response.
 */
export type AgentChatMessageToolConfirmationActionDTO = {
  role: 'action';
  type: 'toolConfirmation';
  actionId: string;
  status: 'ALLOW' | 'DENY';
};

/**
 * Union of all message types that can be sent to the server in a chat request.
 * Action continuation messages each appear as their own element in `messages[]`.
 */
export type AgentRequestMessage =
  | AgentChatMessageUserRequestDTO
  | AgentChatMessageClientToolActionDTO
  | AgentChatMessageToolConfirmationActionDTO;

/**
 * Assistant/agent message in a conversation, including optional data, actions, and reasoning.
 */
export type AgentResponseMessage = {
  role: 'agent';
  content: {
    type: 'text';
    text: string;
  };
  /** Structured data attached to the message (instances, images, files, ...). Loosely typed for now. */
  data?: Record<string, unknown>[];
  actions?: AgentActionResponse[];
  /** Reasoning steps of the agent. Loosely typed for now. */
  reasoning?: Record<string, unknown>[];
  agentExternalId?: string;
};
