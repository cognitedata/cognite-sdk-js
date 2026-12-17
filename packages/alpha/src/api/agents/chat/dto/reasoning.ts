import type { ToolCallDetailDTO } from './tool-results';

export type ReasoningData = {
  type: 'toolCall';
  toolCall?: ToolCallDetailDTO;
};

export type ReasoningContent = {
  type: 'text';
  text: string;
};

/**
 * Reasoning steps (e.g. tool calls) associated with an agent response message.
 */
export type AgentReasoning = {
  data?: ReasoningData[];
  content: ReasoningContent[];
};
