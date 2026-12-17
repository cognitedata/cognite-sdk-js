import type { ClientDataDTO } from './dto/instance-data';
import type {
  AgentChatMessageClientToolActionDTO,
  AgentChatMessageToolConfirmationActionDTO,
  AgentChatMessageUserRequestDTO,
  AgentChatMessageUserSessionDTO,
  AgentRequestMessage,
} from './dto/messages';

/**
 * Inputs describing the action responses to include in a continuation request.
 * Each variant maps one-to-one to the corresponding wire DTO shape.
 */
export type ToolConfirmationActionInput = {
  type: 'toolConfirmation';
  actionId: string;
  status: 'ALLOW' | 'DENY';
};

export type ClientToolActionInput = {
  type: 'clientTool';
  /** Matches `AgentClientToolActionResponse.id` from the prior agent result. */
  actionId?: string;
  /** Tool result text. Sent as `content.text` on the wire. */
  result?: string;
  /** Returned on the resulting agent message's `data`, without being shown to the agent. */
  data?: ClientDataDTO[];
};

export type UserSessionActionInput = {
  type: 'userSession';
  actionId: string;
  nonce: string;
};

export type AgentActionInput =
  | ToolConfirmationActionInput
  | ClientToolActionInput
  | UserSessionActionInput;

export type BuildRequestMessagesInput = {
  /** Text message from the user. Required unless this is a pure action continuation. */
  userMessage?: AgentChatMessageUserRequestDTO['content'];
  /** Action responses to send back after the agent issued requests last turn. */
  actions?: AgentActionInput[];
};

/**
 * Builds the `messages` array for an `AgentChatRequest`.
 *
 * - User-only: `[{ role: 'user', content: userMessage }]`
 * - Action-only continuation: one `role: 'action'` message per action
 * - Both present: user message first, then one action message per action
 *
 * Each action becomes its own message in `messages[]` — matching the wire
 * contract used by `ApiAgentRuntimeService` and `@fusion/ai-services`.
 */
export function buildRequestMessages(
  input: BuildRequestMessagesInput
): AgentRequestMessage[] {
  const result: AgentRequestMessage[] = [];

  if (input.userMessage !== undefined) {
    const userMsg: AgentChatMessageUserRequestDTO = {
      role: 'user',
      content: input.userMessage,
    };
    result.push(userMsg);
  }

  if (input.actions !== undefined) {
    for (const action of input.actions) {
      result.push(mapActionToMessage(action));
    }
  }

  return result;
}

function mapActionToMessage(
  action: AgentActionInput
):
  | AgentChatMessageClientToolActionDTO
  | AgentChatMessageToolConfirmationActionDTO
  | AgentChatMessageUserSessionDTO {
  switch (action.type) {
    case 'toolConfirmation':
      return {
        role: 'action',
        type: 'toolConfirmation',
        actionId: action.actionId,
        status: action.status,
      };
    case 'clientTool':
      return {
        role: 'action',
        type: 'clientTool',
        ...(action.actionId !== undefined && { actionId: action.actionId }),
        content: {
          type: 'text',
          ...(action.result !== undefined && { text: action.result }),
        },
        ...(action.data !== undefined && { data: action.data }),
      };
    case 'userSession':
      return {
        role: 'action',
        type: 'userSession',
        actionId: action.actionId,
        nonce: action.nonce,
      };
  }
}
