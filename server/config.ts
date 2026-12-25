import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COST, type Cost } from '#auth';

export interface Config {
  /** PostgreSQL address. Empty = the SQLite file db. */ postgres: string;
  /** false = no disk of our own, as on a serverless host. Files, corrections.json and map builds are then not available. */ files: boolean;
  /** Mixed into the keys of rate limits, so a copy of the database shows no network addresses. */ secret: string;
  host: string; port: number; db: string; dist: string; world: string; corrections: string; rulesFile: string; /** the rules themselves, when there is no file */ rules?: { version: string }; rulesScript: string;
  cors: string[]; trustProxy: boolean; csp: string; log: boolean; cost: Cost; now: () => number;
}
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; "
  + "connect-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

export function loadConfig(env: NodeJS.ProcessEnv = process.env, root = ROOT): Config {
  const port = Number(env.DD_PORT ?? 8787); if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('DD_PORT is not a port number.');
  const pub = join(root, 'public/world'), dist = env.DD_DIST ?? join(root, 'dist');
  return {
    postgres: env.DATABASE_URL ?? '', files: true, secret: env.DD_SECRET || env.DATABASE_URL || randomBytes(32).toString('hex'),
    host: env.DD_HOST ?? '127.0.0.1', port, db: env.DD_DB ?? join(root, 'server/data/drive-dubai.db'), dist, world: env.DD_WORLD ?? (existsSync(pub) ? pub : join(dist, 'world')),
    corrections: env.DD_CORRECTIONS ?? join(root, 'data/overrides/corrections.json'), rulesFile: join(root, 'data/rules/uae-dubai.v1.json'), rulesScript: join(root, 'scripts/validate-rules.mjs'),
    cors: (env.DD_CORS_ORIGINS ?? '').split(',').map(s => s.trim()).filter(Boolean), trustProxy: env.DD_TRUST_PROXY === '1', csp: env.DD_CSP ?? CSP, log: env.DD_LOG !== '0', cost: COST, now: Date.now,
  };
}
