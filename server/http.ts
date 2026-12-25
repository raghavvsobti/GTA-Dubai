import type { IncomingMessage, ServerResponse } from 'node:http';

/** An error the caller may see. Everything else becomes a plain 500. */
export class HttpError extends Error {
  status: number; code: string; extra: Record<string, unknown>;
  constructor(status: number, code: string, message: string, extra: Record<string, unknown> = {}) { super(message); this.status = status; this.code = code; this.extra = extra; }
}
export const invalid = (details: string[]) => new HttpError(400, 'invalid', details[0] ?? 'The request is not valid.', { details });

const MAX_DEPTH = 40;
function tooDeep(s: string): boolean {
  let depth = 0, str = false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (str) { if (c === 92) i++; else if (c === 34) str = false; } else if (c === 34) str = true;
    else if (c === 91 || c === 123) { if (++depth > MAX_DEPTH) return true; } else if (c === 93 || c === 125) depth--;
  }
  return false;
}

export async function readJson(req: IncomingMessage, limit: number): Promise<Record<string, unknown>> {
  if (!/^application\/json\s*(;|$)/i.test(req.headers['content-type'] ?? '')) throw new HttpError(415, 'content_type', 'Send the body as application/json.');
  const big = () => new HttpError(413, 'too_large', `The body is larger than ${limit} bytes.`);
  if (Number(req.headers['content-length'] ?? 0) > limit) throw big();
  const parts: Buffer[] = []; let size = 0;
  // Leaving the loop early would destroy the socket before the answer is sent.
  await new Promise<void>((done, fail) => {
    req.on('data', (c: Buffer) => { size += c.length; if (size > limit) { req.removeAllListeners('data'); req.resume(); fail(big()); } else parts.push(c); });
    req.on('end', done); req.on('error', () => fail(new HttpError(400, 'aborted', 'The body did not arrive.'))); req.on('aborted', () => fail(new HttpError(400, 'aborted', 'The body did not arrive.')));
  });
  let v: unknown;
  try { const s = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts)); if (tooDeep(s)) throw 0; v = JSON.parse(s); } catch { throw new HttpError(400, 'json', 'The body is not valid JSON.'); }
  if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new HttpError(400, 'json', 'The body must be a JSON object.');
  return v as Record<string, unknown>;
}

export function sendJson(res: ServerResponse, status: number, body: unknown) {
  const b = body === undefined ? null : Buffer.from(JSON.stringify(body));
  if (b) { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Content-Length', b.length); }
  res.writeHead(status); res.end(b ?? undefined);
}

/** Fixed windows in the memory of one process, against floods. Limits that protect accounts live in the database. */
export class RateLimiter {
  private m = new Map<string, { n: number; until: number }>();
  private now: () => number;
  constructor(now: () => number = Date.now) { this.now = now; }
  /** Seconds to wait, or 0 when the key is under its limit. */
  blocked(key: string, limit: number): number { const e = this.m.get(key), t = this.now(); return e && e.until > t && e.n >= limit ? Math.ceil((e.until - t) / 1000) : 0; }
  hit(key: string, windowMs: number) {
    const t = this.now(), e = this.m.get(key);
    if (e && e.until > t) e.n++; else { if (this.m.size > 50000) this.sweep(); this.m.set(key, { n: 1, until: t + windowMs }); }
  }
  clear(key: string) { this.m.delete(key); }
  sweep() { const t = this.now(); for (const [k, e] of this.m) if (e.until <= t) this.m.delete(k); }
}
