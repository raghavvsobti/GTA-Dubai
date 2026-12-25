/** The API on a serverless host. No disk and no SQLite here: the saves live in PostgreSQL, and everything that needs map files answers 501. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import rules from '../data/rules/uae-dubai.v1.json';
import { createApp, type App } from '#app';
import { loadConfig } from '#config';
import { pgSource, PostgresStorage } from '#storage-postgres';

let app: Promise<App> | null = null;
const start = async (url: string) => createApp({ ...loadConfig({ ...process.env, DATABASE_URL: url, DD_TRUST_PROXY: '1' }), files: false, rules }, await PostgresStorage.open(await pgSource(url, 3)));
function refuse(res: ServerResponse, code: string, message: string) {
  res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '10' }); res.end(JSON.stringify({ error: { code, message } }));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) return refuse(res, 'setup', 'This server has no database yet. Set DATABASE_URL in the project settings and deploy again.');
  let a: App;
  try { a = await (app ??= start(url)); } catch (e) { app = null; console.error('The API did not start:', (e as { code?: string }).code ?? '', (e as Error).message); return refuse(res, 'database', 'The database does not answer. Try again in a moment.'); }
  await a.handle(req, res);
}
