/** A promise that can be settled from outside. */
export type Deferred = {
  promise: Promise<void>;
  resolve: () => void;
};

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

/**
 * Emits a single SSE data chunk once `releaseChunk` resolves, then blocks on
 * `releaseClose` before closing. Remaining payloads are never sent — use this
 * to test client-side abort after a partial response without wall-clock delays.
 */
export function createDeferredPartialSseReadableStream(
  chunkPayload: string,
  gates: {
    releaseChunk: Deferred;
    releaseClose: Deferred;
  }
): ReadableStream<Uint8Array> {
  return new ReadableStream({
    async start(controller: ReadableStreamDefaultController<Uint8Array>) {
      await gates.releaseChunk.promise;
      controller.enqueue(sseDataLine(chunkPayload));
      await gates.releaseClose.promise;
      controller.close();
    },
  });
}
