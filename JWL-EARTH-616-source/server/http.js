export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function json(value, status = 200, headers = {}) {
  return Response.json(value, {
    status,
    headers: {
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  });
}

export function error(status, message, code) {
  throw new HttpError(status, message, code);
}

export async function readBytes(request, limit, message) {
  if (Number(request.headers.get('content-length')) > limit) error(413, message);
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel().catch(() => {});
        error(413, message);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function body(request) {
  const content = await readBytes(request, 25_000, 'This form is too large.');
  let value;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(content));
  } catch {
    error(400, 'The form could not be read.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) error(400, 'Invalid form.');
  return value;
}

export function requireSameOrigin(request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    error(403, 'Open the dashboard directly to make changes.');
  }
}
