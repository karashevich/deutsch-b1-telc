export class RequestError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

export const hasText = (value) => typeof value === 'string' && value.trim().length > 0;

export function voiceJson(value, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function readRequestBody(request, limit) {
  if (Number(request.headers.get('Content-Length')) > limit) throw new RequestError(413, 'invalid');
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      length += chunk.value.byteLength;
      if (length > limit) throw new RequestError(413, 'invalid');
      chunks.push(chunk.value);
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

export async function readJson(request, limit) {
  if (request.headers.get('Content-Type') !== 'application/json') throw new RequestError(415, 'invalid');
  const bytes = await readRequestBody(request, limit);
  let value;
  try {
    value = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new RequestError(400, 'invalid');
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  throw new RequestError(400, 'invalid');
}
