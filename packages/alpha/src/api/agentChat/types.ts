import type {
  AgentChatMessageAgentResponseDTO,
  AgentSessionChunkResponse,
  AgentSessionProgressResponse,
  AgentSessionRequest,
  AgentSessionResultResponse,
} from './types.gen';

export * from './types.gen';

/** A message the caller sends: a user message or an action continuation. */
export type AgentRequestMessage = AgentSessionRequest['messages'][number];

/** The agent message of one completed round. */
export type AgentResponseMessage = AgentChatMessageAgentResponseDTO;

/**
 * Optional context to anchor the agent's scope (data models, instance spaces, timezone, ...).
 * Not yet part of the published OpenAPI document.
 */
export type AgentSessionContextDTO = {
  dataModels?: { space: string; externalId: string; version: string }[];
  instanceSpaces?: string[];
  timeZone?: string;
  appContext?: string;
  skills?: string[];
  subagents?: string[];
};

/** Request body of `POST /ai/agents/chat`, plus the not yet documented `contextInformation`. */
export type AgentChatRequest = Omit<AgentSessionRequest, 'agentExternalId'> & {
  agentExternalId: string;
  contextInformation?: AgentSessionContextDTO;
};

export type AgentResultResponse = AgentSessionResultResponse & {
  type: 'result';
  cursor: string;
};
export type AgentProgressResponse = AgentSessionProgressResponse & {
  type: 'progress';
};
export type AgentChunkResponse = AgentSessionChunkResponse & {
  type: 'responseChunk';
};

/** Wrapper shape used in every SSE message envelope. */
export type AgentStreamResponse = {
  response: AgentResultResponse | AgentProgressResponse | AgentChunkResponse;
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
