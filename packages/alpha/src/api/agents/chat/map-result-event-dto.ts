import type { AgentResponseMessage } from './dto/messages';
import type { AgentResultResponse } from './dto/session';

export type MappedResultEvent = {
  /** True when this is the first turn of a conversation (no prior cursor). */
  newConversation: boolean;
  /** The agent message for this round. */
  message: AgentResponseMessage;
  /** The cursor to use for subsequent turns. */
  cursor: string;
};

/**
 * Transforms a raw `AgentResultResponse` DTO into the domain event shape
 * consumed by `sendStream`.
 *
 * Cog.ai constructs exactly one message per successful result; callers rely on
 * that API contract rather than re-validating cardinality here.
 *
 * `newConversation` is `true` when the request was sent without a prior cursor
 * (i.e. this is the first turn).
 */
export function mapResultEventDTO(
  result: AgentResultResponse,
  opts: { hadCursor: boolean }
): MappedResultEvent {
  const [message] = result.messages;

  return {
    newConversation: !opts.hadCursor,
    message,
    cursor: result.cursor,
  };
}
