import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, sep } from 'node:path';
import { pipeline } from 'node:stream';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.txt': 'text/plain; charset=utf-8',
};

/** Turns a URL path into safe segments, or null when the path is not allowed. */
export function safeSegments(path: string): string[] | null {
  let p: string; try { p = decodeURIComponent(path); } catch { return null; }
  if (/[\0\\]/.test(p)) return null;
  const s = p.split('/').filter(Boolean);
  return s.some(q => q.startsWith('.') || q.includes(':')) ? null : s;
}

/** Sends one file from root. Returns false when there is nothing to send. */
export async function sendFile(req: IncomingMessage, res: ServerResponse, root: string, segments: string[], versioned: boolean): Promise<boolean> {
  let file: string, base: string, st;
  try {
    base = await realpath(root); file = await realpath(join(base, ...segments)); st = await stat(file);
    if (st.isDirectory()) { file = await realpath(join(file, 'index.html')); st = await stat(file); }
  } catch { return false; }
  // realpath follows links, so a link that leaves the folder fails here.
  if (!st.isFile() || !file.startsWith(base + sep)) return false;
  const etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
  const hashed = segments.length === 2 && segments[0] === 'assets' && /-[\w-]{8,}\.\w+$/.test(file);
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', hashed || versioned ? 'public, max-age=31536000, immutable' : 'no-cache');
  res.setHeader('Accept-Ranges', 'none');
  if ((req.headers['if-none-match'] ?? '').split(',').some(t => t.trim().replace(/^W\//, '') === etag)) { res.writeHead(304); res.end(); return true; }
  // .gz map files are data. The client inflates them, so there is no Content-Encoding header.
  res.setHeader('Content-Type', TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream');
  res.setHeader('Content-Length', st.size);
  res.writeHead(200);
  if (req.method === 'HEAD') { res.end(); return true; }
  await new Promise<void>(done => pipeline(createReadStream(file), res, () => done()));
  return true;
}
