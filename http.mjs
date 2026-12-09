export class RequestError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

export function json(response, value, status = 200) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(value));
}

export async function body(request, maxBytes) {
  let total = 0;
  const chunks = [];
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    total += chunk.length;
    if (total > maxBytes) {
      request.resume();
      throw new RequestError(413, 'invalid');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, total);
}

export const hasText = (value) => typeof value === 'string' && value.trim().length > 0;

export async function jsonBody(request, maxBytes) {
  if (request.headers['content-type'] !== 'application/json') throw new RequestError(415, 'invalid');
  const bytes = await body(request, maxBytes);
  try {
    const value = JSON.parse(bytes.toString('utf8'));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {
    // Invalid input is reported in the same format as other request errors.
  }
  throw new RequestError(400, 'invalid');
}
