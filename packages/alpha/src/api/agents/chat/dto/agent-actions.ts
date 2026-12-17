export type AgentClientToolActionResponse = {
  id: string;
  clientTool: {
    name: string;
    arguments?: string;
  };
  type: 'clientTool';
  caller?: {
    name: string;
    id: string;
  };
};

export type AgentToolConfirmationActionResponse = {
  type: 'toolConfirmation';
  actionId: string;
  toolConfirmation: {
    content: {
      type: 'text';
      text: string;
    };
    toolName: string;
    toolType: string;
    toolArguments: Record<string, unknown>;
    toolDescription: string;
    details?: Record<string, unknown>;
    caller?: {
      name: string;
      id: string;
    };
  };
};

/**
 * Action payloads the agent may return alongside a message (tool calls, confirmations, etc.).
 */
export type AgentActionResponse =
  | AgentToolConfirmationActionResponse
  | AgentClientToolActionResponse;
