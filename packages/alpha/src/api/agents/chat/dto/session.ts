import type { ViewReferenceDTO } from './instance-data';
import type { AgentRequestMessage, AgentResponseMessage } from './messages';

/**
 * Definition of a client-side tool the caller exposes to the agent.
 * Sent as top-level `actions` in the request body when present.
 *
 * Mirrors `ClientToolAction` in `@fusion/ai-services`.
 */
export type ClientToolDefinition = {
  type: 'clientTool';
  clientTool: {
    name: string;
    description?: string;
    /** JSON Schema describing the tool's parameters. Typed loosely to avoid a json-schema dep. */
    parameters: Record<string, unknown>;
  };
};

/**
 * Optional context passed with each request to anchor the agent's scope
 * (data models, instance spaces, timezone, app context, skills, etc.).
 * All fields are optional; undefined fields are omitted from the wire body.
 *
 * Mirrors `AgentSessionContextDTO` in `@fusion/ai-services`.
 * Keep in sync if the ai-services contract changes.
 */
export type AgentSessionContextDTO = {
  dataModels?: ViewReferenceDTO[];
  instanceSpaces?: string[];
  timeZone?: string;
  appContext?: string;
  skills?: string[];
  subagents?: string[];
};

export type AgentResultResponse = {
  type: 'result';
  cursor: string;
  messages: AgentResponseMessage[];
};

/**
 * Structured tool-call data attached to a `progress` event while a tool is
 * executing. `null`/absent for non-tool progress events.
 */
export type ToolCallProgress = {
  toolType: string;
  name: string;
  input: Record<string, unknown>;
};

export type AgentProgressResponse = {
  type: 'progress';
  content: string;
  toolCall?: ToolCallProgress | null;
};

export type AgentChunkResponse = {
  type: 'responseChunk';
  content: string;
};

/**
 * Wrapper shape used in every SSE message envelope.
 */
export type AgentStreamResponse = {
  response: AgentResultResponse | AgentProgressResponse | AgentChunkResponse;
};

export type RetentionPolicy = 'persisted' | 'temporary';

export type AgentChatRequest = {
  agentExternalId: string;
  messages: AgentRequestMessage[];
  /** Pass `AgentResultResponse.cursor` to continue a multi-turn conversation. */
  cursor?: string;
  /** Client-side tool definitions exposed to the agent. Omitted from the wire body when absent. */
  actions?: readonly ClientToolDefinition[];
  /** Contextual information to anchor the agent's scope. Omitted from the wire body when absent. */
  contextInformation?: AgentSessionContextDTO;
  /** Conversation storage policy. Omitted from the wire body when absent. */
  retentionPolicy?: RetentionPolicy;
};

/**
 * Structured error payload the backend sends as an SSE message body
 * instead of a normal response (e.g. rate limit / validation errors).
 */
export type AgentErrorPayloadDTO = {
  error: { message: string };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isAgentErrorPayload(
  parsed: unknown
): parsed is AgentErrorPayloadDTO {
  if (!isRecord(parsed)) return false;
  const error = parsed.error;
  if (!isRecord(error)) return false;
  return typeof error.message === 'string';
}

export function isAgentStreamResponse(
  parsed: unknown
): parsed is AgentStreamResponse {
  if (!isRecord(parsed)) return false;
  const response = parsed.response;
  if (!isRecord(response)) return false;
  return typeof response.type === 'string';
}
