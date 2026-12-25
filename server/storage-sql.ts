/** The Storage logic in plain SQL that SQLite and PostgreSQL both understand. A driver adds the connection and the tables. */
import type { Correction, CorrectionInput } from '#corrections';
import { MOVES, type Act, type AuditRow, type CorrectionRelease, type CorrectionsFile, type Login, type MapRelease, type Metric, type MissionRow, type OverrideRow, type OverrideState, type Report, type ReportState,
  type Result, type Role, type RulesVersion, type Save, type Session, type Storage, type User } from '#storage';

export type Row = Record<string, any>;
/** Placeholders are written as ?. run returns the number of changed rows. */
export interface Db { all(sql: string, ...p: unknown[]): Promise<Row[]>; run(sql: string, ...p: unknown[]): Promise<number> }
/** tx runs one transaction at a time against the other transactions, also between server instances. */
export interface Engine extends Db { tx<T>(f: (d: Db) => Promise<T>): Promise<T>; close(): Promise<void> }

/** SQLite returns JSON columns as text, PostgreSQL as values. Every stored value is an object or a list. */
const parse = (s: unknown) => typeof s === 'string' ? JSON.parse(s) : s ?? null;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const no = (why: Extract<Result<never>, { ok: false }>['why']) => ({ ok: false, why }) as const;
const yes = <T>(value: T) => ({ ok: true, value }) as const;

const toUser = (r: Row): User => ({ id: r.id, name: r.name, role: r.role, created: r.created });
const toSave = (r: Row): Save => ({ rev: r.rev, updated: r.updated, profile: parse(r.profile) });
const toReport = (r: Row): Report => ({ id: r.id, at: r.at, state: r.state, kind: r.kind, note: r.note, lon: r.lon, lat: r.lat, src: r.src, mapVersion: r.map_version, reply: r.reply });
const toOverride = (r: Row): OverrideRow => ({ id: r.id, state: r.state, rev: r.rev, authorId: r.author_id, created: r.created, updated: r.updated, body: parse(r.body) });
const toMission = (r: Row): MissionRow => ({ id: r.id, rev: r.rev, updated: r.updated, mission: parse(r.body) });
/** Staff names come from the users table, so a deleted account leaves only its random id in the audit trail. */
const ACTOR = `CASE WHEN t.actor_id = 'system' THEN 'system' ELSE COALESCE(u.name, 'deleted account') END AS actor`;
/** A filter that is off when its value is null. PostgreSQL needs the type. */
const maybe = (col: string, op = '=', type = 'TEXT') => `(CAST(? AS ${type}) IS NULL OR ${col} ${op} ?)`;
const SESSIONS = 20;

const one = async (d: Db, sql: string, ...p: unknown[]) => (await d.all(sql, ...p))[0] as Row | undefined;
const log = (d: Db, act: Act, action: string, entity: string, id: string, before: unknown, after: unknown) =>
  d.run('INSERT INTO audit (at, actor_id, action, entity, entity_id, before, after, reason) VALUES (?,?,?,?,?,?,?,?)', act.at, act.actorId, action, entity, id,
    before == null ? null : JSON.stringify(before), after == null ? null : JSON.stringify(after), act.reason);

const over = async (d: Db, id: string) => { const r = await one(d, 'SELECT * FROM overrides WHERE id = ? AND deleted = 0', id); return r ? toOverride(r) : null; };
async function saveOver(d: Db, o: OverrideRow, state: OverrideState, body: Correction, act: Act, action: string): Promise<OverrideRow> {
  const next = { ...o, state, body, rev: o.rev + 1, updated: act.at };
  // The id can belong to a row that an editor removed. A rollback brings it back.
  await d.run('UPDATE overrides SET state = ?, body = ?, rev = ?, updated = ?, deleted = 0 WHERE id = ?', state, JSON.stringify(body), next.rev, act.at, o.id);
  await log(d, act, action, 'override', o.id, { state: o.state, body: o.body }, { state, body });
  return next;
}
const lastRelease = async (d: Db) => { const r = await one(d, 'SELECT * FROM correction_releases ORDER BY id DESC LIMIT 1'); return r ? { id: r.id as number, corrections: parse(r.corrections) as Correction[] } : null; };
const releases = async (d: Db, id: number | null) =>
  (await d.all(`SELECT t.id, t.at, t.kind, t.reason, t.restores, json_array_length(t.corrections) AS n, ${ACTOR} FROM correction_releases t LEFT JOIN users u ON u.id = t.actor_id WHERE ${maybe('t.id', '=', 'INTEGER')} ORDER BY t.id DESC`, id, id))
    .map((r): CorrectionRelease => ({ id: r.id, at: r.at, by: r.actor, kind: r.kind, reason: r.reason, restores: r.restores, count: r.n }));
async function release(d: Db, kind: CorrectionRelease['kind'], list: Correction[], restores: number | null, act: Act): Promise<CorrectionRelease> {
  const { id } = (await one(d, 'INSERT INTO correction_releases (at, actor_id, kind, reason, restores, corrections) VALUES (?,?,?,?,?,?) RETURNING id', act.at, act.actorId, kind, act.reason, restores, JSON.stringify(list)))!;
  await log(d, act, `corrections.${kind}`, 'release', String(id), null, { corrections: list.map(c => c.id), restores });
  return (await releases(d, id))[0];
}
/** Hand-written corrections in the file become rows, so a publish never drops them. */
async function adopt(d: Db, list: Correction[], at: string) {
  const act: Act = { actorId: 'system', at, reason: 'Found in data/overrides/corrections.json' };
  for (const c of list) if (!await one(d, 'SELECT 1 AS x FROM overrides WHERE id = ?', c.id)) {
    await d.run(`INSERT INTO overrides (id, state, rev, author_id, created, updated, body) VALUES (?, 'published', 1, NULL, ?, ?, ?)`, c.id, at, at, JSON.stringify(c));
    await log(d, act, 'override.import', 'override', c.id, null, { state: 'published', body: c });
  }
  if (!await lastRelease(d)) await release(d, 'baseline', list, null, { ...act, reason: 'Corrections in place before the first publish' });
}
async function drift(d: Db, list: Correction[]) {
  const last = await lastRelease(d); if (!last) return false;
  const now = new Map(list.map(c => [c.id, c]));
  return last.corrections.some(c => !same(now.get(c.id), c));
}

export class SqlStorage implements Storage {
  protected db: Engine;
  constructor(db: Engine) { this.db = db; }
  close() { return this.db.close(); }

  async createUser(u: User, hash: string, recovery: string | null = null) {
    return await this.db.run('INSERT INTO users (id, name, role, hash, created, recovery) VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING', u.id, u.name, u.role, hash, u.created, recovery) === 1;
  }
  async findLogin(name: string): Promise<Login | null> { const r = await one(this.db, 'SELECT * FROM users WHERE name = ?', name); return r ? { user: toUser(r), hash: r.hash, recovery: r.recovery } : null; }
  setPassword(id: string, hash: string, o: { keep?: string; recovery?: { was: string; now: string } } = {}) {
    return this.db.tx(async d => {
      const n = o.recovery ? await d.run('UPDATE users SET hash = ?, recovery = ? WHERE id = ? AND recovery = ?', hash, o.recovery.now, id, o.recovery.was) : await d.run('UPDATE users SET hash = ? WHERE id = ?', hash, id);
      if (n) await d.run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', id, o.keep ?? '');
      return n === 1;
    });
  }
  async setRecovery(id: string, recovery: string) { await this.db.run('UPDATE users SET recovery = ? WHERE id = ?', recovery, id); }
  setRole(name: string, role: Role) {
    return this.db.tx(async d => {
      const r = await one(d, 'SELECT * FROM users WHERE name = ?', name); if (!r) return false;
      await d.run('UPDATE users SET role = ? WHERE id = ?', role, r.id); await d.run('DELETE FROM sessions WHERE user_id = ?', r.id);
      await log(d, { actorId: 'system', at: new Date().toISOString(), reason: 'admin command line' }, 'user.role', 'user', r.id, { role: r.role }, { role });
      return true;
    });
  }
  async countAdmins() { return (await one(this.db, `SELECT CAST(count(*) AS INTEGER) AS n FROM users WHERE role = 'admin'`))!.n as number; }
  async deleteUser(id: string) { await this.db.run('DELETE FROM users WHERE id = ?', id); }
  async exportUser(id: string) {
    return {
      save: await this.getSave(id), reports: (await this.db.all('SELECT * FROM map_reports WHERE user_id = ? ORDER BY at', id)).map(toReport),
      sessions: (await this.db.all('SELECT created, expires, device FROM sessions WHERE user_id = ? ORDER BY created', id)).map(r => ({ created: r.created as string, expires: r.expires as string, device: r.device as string })),
    };
  }

  addSession(s: Session & { tokenHash: string; userId: string }) {
    return this.db.tx(async d => {
      await d.run('INSERT INTO sessions (token_hash, id, user_id, device, created, expires) VALUES (?,?,?,?,?,?)', s.tokenHash, s.id, s.userId, s.device, s.created, s.expires);
      await d.run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE user_id = ? ORDER BY created DESC, token_hash LIMIT ?)', s.userId, s.tokenHash, s.userId, SESSIONS);
    });
  }
  async sessionUser(hash: string, now: string) { const r = await one(this.db, 'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?', hash, now); return r ? toUser(r) : null; }
  async listSessions(userId: string, hash: string, now: string) {
    return (await this.db.all('SELECT * FROM sessions WHERE user_id = ? AND expires > ? ORDER BY created DESC, id', userId, now)).map(r => ({ id: r.id as string, device: r.device as string, created: r.created as string, expires: r.expires as string, current: r.token_hash === hash }));
  }
  async dropSession(hash: string) { await this.db.run('DELETE FROM sessions WHERE token_hash = ?', hash); }
  async endSession(userId: string, id: string) { return await this.db.run('DELETE FROM sessions WHERE user_id = ? AND id = ?', userId, id) === 1; }
  endSessions(userId: string, keep: string) { return this.db.run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', userId, keep); }
  async prune(now: string, metricsBefore: string) {
    await this.db.run('DELETE FROM sessions WHERE expires <= ?', now); await this.db.run('DELETE FROM limits WHERE until <= ?', Date.parse(now)); await this.db.run('DELETE FROM metrics WHERE day < ?', metricsBefore);
  }

  async take(key: string, max: number, windowMs: number, now: number) {
    const r = (await one(this.db, `INSERT INTO limits (key, n, until) VALUES (?, 1, ?) ON CONFLICT (key) DO UPDATE SET n = CASE WHEN limits.until <= ? THEN 1 ELSE limits.n + 1 END,
      until = CASE WHEN limits.until <= ? THEN excluded.until ELSE limits.until END RETURNING n, until`, key, now + windowMs, now, now))!;
    return r.n > max ? Math.max(1, Math.ceil((Number(r.until) - now) / 1000)) : 0;
  }
  async clearLimit(key: string) { await this.db.run('DELETE FROM limits WHERE key = ?', key); }

  async getSave(userId: string) { const r = await one(this.db, 'SELECT * FROM saves WHERE user_id = ?', userId); return r ? toSave(r) : null; }
  async putSave(userId: string, baseRev: number, profile: Record<string, unknown>, updated: string) {
    const rev = baseRev + 1, body = JSON.stringify({ ...profile, rev });
    // The answer comes from the statement that wrote. A read afterwards can see the save of another device.
    const r = baseRev === 0 ? await one(this.db, 'INSERT INTO saves (user_id, rev, updated, profile) VALUES (?, 1, ?, ?) ON CONFLICT DO NOTHING RETURNING *', userId, updated, body)
      : await one(this.db, 'UPDATE saves SET rev = ?, updated = ?, profile = ? WHERE user_id = ? AND rev = ? RETURNING *', rev, updated, body, userId, baseRev);
    return { ok: !!r, save: r ? toSave(r) : await this.getSave(userId) };
  }

  async addReport(r: Omit<Report, 'state' | 'reply'>, userId: string | null) {
    await this.db.run('INSERT INTO map_reports (id, user_id, at, kind, note, lon, lat, src, map_version) VALUES (?,?,?,?,?,?,?,?,?)', r.id, userId, r.at, r.kind, r.note, r.lon, r.lat, r.src, r.mapVersion);
  }
  async listReports(state: ReportState | null, limit: number) { return (await this.db.all(`SELECT * FROM map_reports WHERE ${maybe('state')} ORDER BY at DESC LIMIT ?`, state, state, limit)).map(toReport); }
  patchReport(id: string, change: { state?: ReportState; reply?: string }, act: Act) {
    return this.db.tx(async d => {
      const r = await one(d, 'SELECT * FROM map_reports WHERE id = ?', id); if (!r) return null;
      const state = change.state ?? r.state, reply = change.reply ?? r.reply;
      await d.run('UPDATE map_reports SET state = ?, reply = ? WHERE id = ?', state, reply, id);
      await log(d, act, 'report.update', 'report', id, { state: r.state, reply: r.reply }, { state, reply });
      return toReport({ ...r, state, reply });
    });
  }

  async listOverrides(state: OverrideState | null) { return (await this.db.all(`SELECT * FROM overrides WHERE deleted = 0 AND ${maybe('state')} ORDER BY created DESC, id`, state, state)).map(toOverride); }
  getOverride(id: string) { return over(this.db, id); }
  createOverride(c: Correction, act: Act) {
    return this.db.tx(async d => {
      await d.run(`INSERT INTO overrides (id, state, rev, author_id, created, updated, body) VALUES (?, 'draft', 1, ?, ?, ?, ?)`, c.id, act.actorId, act.at, act.at, JSON.stringify(c));
      await log(d, act, 'override.create', 'override', c.id, null, { state: 'draft', body: c });
      return (await over(d, c.id))!;
    });
  }
  editOverride(id: string, rev: number, input: CorrectionInput, act: Act) {
    return this.db.tx(async (d): Promise<Result<OverrideRow>> => {
      const o = await over(d, id); if (!o) return no('missing'); if (o.rev !== rev) return no('stale'); if (o.state === 'published') return no('state');
      const { id: i, author, date } = o.body;
      return yes(await saveOver(d, o, 'draft', { id: i, ...input, author, date } as Correction, act, 'override.edit'));
    });
  }
  moveOverride(id: string, rev: number, to: OverrideState, act: Act) {
    return this.db.tx(async (d): Promise<Result<OverrideRow>> => {
      const o = await over(d, id); if (!o) return no('missing'); if (o.rev !== rev) return no('stale'); if (!MOVES[o.state].includes(to)) return no('state');
      return yes(await saveOver(d, o, to, o.body, act, `override.${to}`));
    });
  }
  deleteOverride(id: string, rev: number, act: Act) {
    return this.db.tx(async (d): Promise<Result<null>> => {
      const o = await over(d, id); if (!o) return no('missing'); if (o.rev !== rev) return no('stale'); if (o.state === 'published') return no('state');
      await d.run('UPDATE overrides SET deleted = 1, rev = rev + 1, updated = ? WHERE id = ?', act.at, id);
      await log(d, act, 'override.delete', 'override', id, { state: o.state, body: o.body }, null);
      return yes(null);
    });
  }

  adoptCorrections(file: CorrectionsFile, at: string) { return this.db.tx(async d => adopt(d, file.read(), at)); }
  async correctionsDrift(file: CorrectionsFile) { return drift(this.db, file.read()); }
  publish(file: CorrectionsFile, acceptDrift: boolean, act: Act) {
    return this.db.tx(async (d): Promise<Result<CorrectionRelease>> => {
      const now = file.read(); await adopt(d, now, act.at);
      if (!acceptDrift && await drift(d, now)) return no('drift');
      const rows = (await d.all(`SELECT * FROM overrides WHERE deleted = 0 AND state IN ('approved','published') ORDER BY created, id`)).map(toOverride), list = rows.map(o => o.body);
      if (rows.every(o => o.state === 'published') && now.length === list.length && list.every(c => now.some(q => same(q, c)))) return no('empty');
      for (const o of rows) if (o.state === 'approved') await saveOver(d, o, 'published', o.body, act, 'override.published');
      const rel = await release(d, 'publish', list, null, act);
      file.write(list); // Last step. If it throws, the transaction rolls back.
      return yes(rel);
    });
  }
  rollback(id: number, file: CorrectionsFile, act: Act) {
    return this.db.tx(async (d): Promise<Result<CorrectionRelease>> => {
      const target = await one(d, 'SELECT corrections FROM correction_releases WHERE id = ?', id); if (!target) return no('missing');
      if ((await lastRelease(d))!.id === id) return no('empty');
      await adopt(d, file.read(), act.at);
      const list = parse(target.corrections) as Correction[], keep = new Set(list.map(c => c.id));
      for (const r of await d.all(`SELECT * FROM overrides WHERE deleted = 0 AND state = 'published'`)) if (!keep.has(r.id)) await saveOver(d, toOverride(r), 'draft', parse(r.body), act, 'override.rolled_back');
      for (const c of list) {
        const o = toOverride((await one(d, 'SELECT * FROM overrides WHERE id = ?', c.id))!), gone = !await over(d, c.id);
        if (gone || o.state !== 'published' || !same(o.body, c)) await saveOver(d, o, 'published', c, act, 'override.restored');
      }
      const rel = await release(d, 'rollback', list, id, act);
      file.write(list);
      return yes(rel);
    });
  }
  listCorrectionReleases() { return releases(this.db, null); }
  async correctionsAt(at: string) {
    const r = await one(this.db, 'SELECT corrections FROM correction_releases WHERE at <= ? ORDER BY id DESC LIMIT 1', at) ?? await one(this.db, 'SELECT corrections FROM correction_releases ORDER BY id LIMIT 1');
    return r ? parse(r.corrections) as Correction[] : [];
  }

  async noteMapRelease(version: string, hash: string, manifest: unknown, at: string) { await this.db.run('INSERT INTO map_releases (version, hash, seen, manifest) VALUES (?,?,?,?) ON CONFLICT DO NOTHING', version, hash, at, JSON.stringify(manifest)); }
  async listMapReleases() { return (await this.db.all('SELECT * FROM map_releases ORDER BY seen DESC, rowid DESC')).map((r): MapRelease => ({ version: r.version, seen: r.seen, manifest: parse(r.manifest) })); }

  async listMissions() { return (await this.db.all('SELECT * FROM missions ORDER BY id')).map(toMission); }
  putMission(id: string, rev: number, mission: unknown, act: Act) {
    return this.db.tx(async (d): Promise<Result<MissionRow>> => {
      const old = await one(d, 'SELECT * FROM missions WHERE id = ?', id);
      if ((old?.rev ?? 0) !== rev) return no(old && rev === 0 ? 'exists' : 'stale');
      await d.run('INSERT INTO missions (id, rev, updated, body) VALUES (?,?,?,?) ON CONFLICT (id) DO UPDATE SET rev = excluded.rev, updated = excluded.updated, body = excluded.body', id, rev + 1, act.at, JSON.stringify(mission));
      await log(d, act, old ? 'mission.edit' : 'mission.create', 'mission', id, old ? parse(old.body) : null, mission);
      return yes(toMission((await one(d, 'SELECT * FROM missions WHERE id = ?', id))!));
    });
  }
  deleteMission(id: string, rev: number, act: Act) {
    return this.db.tx(async (d): Promise<Result<null>> => {
      const old = await one(d, 'SELECT * FROM missions WHERE id = ?', id); if (!old) return no('missing'); if (old.rev !== rev) return no('stale');
      await d.run('DELETE FROM missions WHERE id = ?', id); await log(d, act, 'mission.delete', 'mission', id, parse(old.body), null);
      return yes(null);
    });
  }

  async getRules(version: string | null) { const r = await one(this.db, `SELECT version, body FROM rules_versions WHERE ${maybe('version')} ORDER BY seq DESC LIMIT 1`, version, version); return r ? { version: r.version as string, data: parse(r.body) } : null; }
  async listRules() {
    return (await this.db.all(`SELECT t.version, t.at, t.reason, ${ACTOR} FROM rules_versions t LEFT JOIN users u ON u.id = t.actor_id ORDER BY t.seq DESC`))
      .map((r, i): RulesVersion => ({ version: r.version, at: r.at, by: r.actor, reason: r.reason, current: i === 0 }));
  }
  addRules(version: string, data: unknown, act: Act) {
    return this.db.tx(async (d): Promise<Result<RulesVersion>> => {
      const last = await one(d, 'SELECT version FROM rules_versions ORDER BY seq DESC LIMIT 1');
      if (!await d.run('INSERT INTO rules_versions (version, at, actor_id, reason, body) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING', version, act.at, act.actorId, act.reason, JSON.stringify(data))) return no('exists');
      await log(d, act, 'rules.version', 'rules', version, last ? { version: last.version } : null, { version });
      return yes({ version, at: act.at, by: '', reason: act.reason, current: true });
    });
  }

  async addMetric(m: Metric) { await this.db.run('INSERT INTO metrics (day, tier, renderer, fps_p50, fps_p5, tile_load_ms) VALUES (?,?,?,?,?,?)', m.day, m.tier, m.renderer, m.fpsP50, m.fpsP5, m.tileLoadMs); }
  async metricsSince(day: string, limit: number) {
    return (await this.db.all('SELECT * FROM metrics WHERE day >= ? ORDER BY day DESC LIMIT ?', day, limit)).map((r): Metric => ({ day: r.day, tier: r.tier, renderer: r.renderer, fpsP50: r.fps_p50, fpsP5: r.fps_p5, tileLoadMs: r.tile_load_ms }));
  }

  async audit(q: { entity?: string; entityId?: string; before?: number; limit: number }) {
    const e = q.entity ?? null, i = q.entityId ?? null, b = q.before ?? null;
    return (await this.db.all(`SELECT t.*, ${ACTOR} FROM audit t LEFT JOIN users u ON u.id = t.actor_id WHERE ${maybe('t.entity')} AND ${maybe('t.entity_id')} AND ${maybe('t.id', '<', 'INTEGER')} ORDER BY t.id DESC LIMIT ?`, e, e, i, i, b, b, q.limit))
      .map((r): AuditRow => ({ id: r.id, at: r.at, actor: r.actor, actorId: r.actor_id, action: r.action, entity: r.entity, entityId: r.entity_id, before: parse(r.before), after: parse(r.after), reason: r.reason }));
  }
}
