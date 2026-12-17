export const SSE_HEADERS = {
  'content-type': 'text/event-stream',
  'cache-control': 'no-cache',
  connection: 'keep-alive',
} as const;

/** Encodes a single SSE `data:` line. */
export function sseDataLine(payload: string): Uint8Array {
  return new TextEncoder().encode(`data: ${payload}\n\n`);
}

/** Wraps a stream response object in the wire envelope. */
export function sseResponseEnvelope(response: {
  type: string;
  content?: string;
  cursor?: string;
  messages?: unknown[];
}): string {
  return JSON.stringify({ response });
}

/** Builds a ReadableStream that emits all SSE `data:` lines then closes. */
export function createSseReadableStream(
  payloads: string[]
): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller: ReadableStreamDefaultController<Uint8Array>) {
      for (const payload of payloads) {
        controller.enqueue(sseDataLine(payload));
      }
      controller.close();
    },
  });
}
