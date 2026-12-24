import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { text } from 'node:stream/consumers';
import { cleanName, hashPassword, passwordProblem } from '#auth';
import { loadConfig } from '#config';
import { SqliteStorage } from '#storage-sqlite';

const USAGE = `Usage:
  node server/admin-cli.ts create-admin <user>       password from DD_ADMIN_PASSWORD or stdin
  node server/admin-cli.ts set-role <user> <role>    role is player, editor or admin`;
const stop = (m: string): never => { console.error(m); process.exit(1); };

const [cmd, who, role] = process.argv.slice(2), name = cleanName(who);
if (!cmd || !name) stop(USAGE);
const cfg = loadConfig(); mkdirSync(dirname(cfg.db), { recursive: true, mode: 0o700 });
const db = new SqliteStorage(cfg.db);
if (cmd === 'create-admin') {
  if (!process.env.DD_ADMIN_PASSWORD && process.stdin.isTTY) console.error('Type the password, then press Enter and Ctrl+D. It shows on screen.');
  const password = process.env.DD_ADMIN_PASSWORD ?? (await text(process.stdin)).replace(/\r?\n$/, ''), bad = passwordProblem(password, name!);
  if (bad) stop(bad);
  if (!await db.createUser({ id: randomUUID(), name: name!, role: 'admin', created: new Date().toISOString() }, await hashPassword(password, cfg.cost))) stop('This username exists. Use set-role to change its role.');
  console.log(`Created admin ${name}.`);
} else if (cmd === 'set-role') {
  if (role !== 'player' && role !== 'editor' && role !== 'admin') stop(USAGE);
  if (!await db.setRole(name!, role as 'player')) stop('This username does not exist.');
  console.log(`${name} is now ${role}. Open sessions were closed.`);
} else stop(USAGE);
db.close();
