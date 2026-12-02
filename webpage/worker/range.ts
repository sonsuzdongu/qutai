/**
 * Byte ranges for the films under /video/ (WEB-21). The static assets answer every request with the whole file (200),
 * but Safari on iPhone, iPad and Mac plays a video only from a server that answers a Range request with 206 Partial
 * Content. The films are a few MB, so the Worker reads the file and returns the asked part.
 *
 * One range per request (what browsers send for video). A header this doesn't understand (several ranges, other
 * units) is ignored and the whole file is sent, which HTTP allows; a range that starts past the end gets 416.
 */
export async function withRange(request: Request, file: Response): Promise<Response> {
  const headers = new Headers(file.headers);
  headers.set('Accept-Ranges', 'bytes');
  const head = request.method === 'HEAD';
  const range = request.headers.get('Range');
  if (file.status !== 200 || !range) return new Response(head ? null : file.body, { status: file.status, headers });

  const body = await file.arrayBuffer();
  const size = body.byteLength;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m || (m[1] === '' && m[2] === '')) return new Response(head ? null : body, { status: 200, headers });

  let start: number;
  let end: number;
  if (m[1] === '') {
    // "bytes=-500": the last 500 bytes.
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) {
    headers.set('Content-Range', `bytes */${size}`);
    headers.delete('Content-Length');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(head ? null : body.slice(start, end + 1), { status: 206, headers });
}
