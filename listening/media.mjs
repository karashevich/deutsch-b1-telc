export function audioResponse(bytes, method, range) {
  const size = bytes.length;
  const headers = {
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
    'Content-Length': size,
    'Content-Type': 'audio/webm',
  };
  if (method === 'HEAD') return new Response(null, { headers });

  const requested = /^bytes=(\d*)-(\d*)$/i.exec(range ?? '');
  if (!requested || (!requested[1] && !requested[2])) return new Response(bytes, { headers });

  const [, from, to] = requested;
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  if (start >= size || start > end) {
    return new Response(null, {
      status: 416,
      headers: { ...headers, 'Content-Length': 0, 'Content-Range': `bytes */${size}` },
    });
  }
  return new Response(bytes.subarray(start, end + 1), {
    status: 206,
    headers: {
      ...headers,
      'Content-Length': end - start + 1,
      'Content-Range': `bytes ${start}-${end}/${size}`,
    },
  });
}
