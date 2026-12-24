import { DatabaseSync } from 'node:sqlite';
import type { Correction, CorrectionInput } from '#corrections';
import { MOVES, type Act, type AuditRow, type CorrectionRelease, type CorrectionsFile, type MapRelease, type Metric, type MissionRow, type OverrideRow, type OverrideState, type Report, type ReportState,
  type Result, type Role, type RulesVersion, type Save, type Storage, type User } from '#storage';

const SCHEMA = `
CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, role TEXT NOT NULL CHECK (role IN ('player','editor','admin')), hash TEXT NOT NULL, created TEXT NOT NULL) STRICT;
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created TEXT NOT NULL, expires TEXT NOT NULL) STRICT;
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE saves (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, rev INTEGER NOT NULL, updated TEXT NOT NULL, profile TEXT NOT NULL) STRICT;
CREATE TABLE map_reports (id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE CASCADE, at TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','confirmed','resolved','rejected')),
  kind TEXT NOT NULL, note TEXT NOT NULL, lon REAL NOT NULL, lat REAL NOT NULL, src TEXT, map_version TEXT NOT NULL, reply TEXT NOT NULL DEFAULT '') STRICT;
CREATE INDEX map_reports_state ON map_reports(state, at);
CREATE INDEX map_reports_user ON map_reports(user_id);
CREATE TABLE overrides (id TEXT PRIMARY KEY, state TEXT NOT NULL CHECK (state IN ('draft','approved','rejected','published')), rev INTEGER NOT NULL, author_id TEXT, created TEXT NOT NULL, updated TEXT NOT NULL,
  body TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0) STRICT;
CREATE INDEX overrides_state ON overrides(state);
CREATE TABLE audit (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor_id TEXT NOT NULL, action TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT NOT NULL, before TEXT, after TEXT, reason TEXT NOT NULL) STRICT;
CREATE INDEX audit_entity ON audit(entity, entity_id);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT, 'audit is append-only'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT, 'audit is append-only'); END;
CREATE TABLE correction_releases (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor_id TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('baseline','publish','rollback')), reason TEXT NOT NULL,
  restores INTEGER REFERENCES correction_releases(id), corrections TEXT NOT NULL) STRICT;
CREATE TABLE map_releases (version TEXT NOT NULL, hash TEXT NOT NULL, seen TEXT NOT NULL, manifest TEXT NOT NULL, PRIMARY KEY (version, hash)) STRICT;
CREATE TABLE missions (id TEXT PRIMARY KEY, rev INTEGER NOT NULL, updated TEXT NOT NULL, body TEXT NOT NULL) STRICT;
CREATE TABLE rules_versions (seq INTEGER PRIMARY KEY AUTOINCREMENT, version TEXT NOT NULL UNIQUE, at TEXT NOT NULL, actor_id TEXT NOT NULL, reason TEXT NOT NULL, body TEXT NOT NULL) STRICT;
CREATE TRIGGER rules_no_update BEFORE UPDATE ON rules_versions BEGIN SELECT RAISE(ABORT, 'rules versions are append-only'); END;
CREATE TRIGGER rules_no_delete BEFORE DELETE ON rules_versions BEGIN SELECT RAISE(ABORT, 'rules versions are append-only'); END;
CREATE TABLE metrics (day TEXT NOT NULL, tier TEXT NOT NULL, renderer TEXT NOT NULL, fps_p50 REAL NOT NULL, fps_p5 REAL NOT NULL, tile_load_ms REAL NOT NULL) STRICT;
CREATE INDEX metrics_day ON metrics(day);
`;

type Row = Record<string, any>;
const parse = (s: string | null) => s === null ? null : JSON.parse(s);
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

export class SqliteStorage implements Storage {
  private db: DatabaseSync;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA secure_delete = ON;');
    const { user_version: v } = this.one('PRAGMA user_version')!;
    if (v === 0) this.tx(() => { this.db.exec(SCHEMA); this.db.exec('PRAGMA user_version = 1'); });
    else if (v !== 1) throw new Error(`Database version ${v} is newer than this server.`);
  }
  close() { this.db.close(); }

  private one(sql: string, ...p: any[]): Row | undefined { return this.db.prepare(sql).get(...p) as Row | undefined; }
  private all(sql: string, ...p: any[]): Row[] { return this.db.prepare(sql).all(...p) as Row[]; }
  private run(sql: string, ...p: any[]): number { return Number(this.db.prepare(sql).run(...p).changes); }
  private tx<T>(f: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try { const r = f(); this.db.exec('COMMIT'); return r; } catch (e) { if (this.db.isTransaction) this.db.exec('ROLLBACK'); throw e; }
  }
  private log(act: Act, action: string, entity: string, id: string, before: unknown, after: unknown) {
    this.run('INSERT INTO audit (at, actor_id, action, entity, entity_id, before, after, reason) VALUES (?,?,?,?,?,?,?,?)', act.at, act.actorId, action, entity, id,
      before == null ? null : JSON.stringify(before), after == null ? null : JSON.stringify(after), act.reason);
  }

  async createUser(u: User, hash: string) { return this.run('INSERT INTO users (id, name, role, hash, created) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING', u.id, u.name, u.role, hash, u.created) === 1; }
  async findLogin(name: string) { const r = this.one('SELECT * FROM users WHERE name = ?', name); return r ? { user: toUser(r), hash: r.hash as string } : null; }
  async setRole(name: string, role: Role) {
    return this.tx(() => {
      const r = this.one('SELECT * FROM users WHERE name = ?', name); if (!r) return false;
      this.run('UPDATE users SET role = ? WHERE id = ?', role, r.id); this.run('DELETE FROM sessions WHERE user_id = ?', r.id);
      this.log({ actorId: 'system', at: new Date().toISOString(), reason: 'admin command line' }, 'user.role', 'user', r.id, { role: r.role }, { role });
      return true;
    });
  }
  async countAdmins() { return this.one(`SELECT count(*) AS n FROM users WHERE role = 'admin'`)!.n as number; }
  async deleteUser(id: string) { this.run('DELETE FROM users WHERE id = ?', id); }
  async exportUser(id: string) {
    return {
      save: await this.getSave(id), reports: this.all('SELECT * FROM map_reports WHERE user_id = ? ORDER BY at', id).map(toReport),
      sessions: this.all('SELECT created, expires FROM sessions WHERE user_id = ? ORDER BY created', id).map(r => ({ created: r.created as string, expires: r.expires as string })),
    };
  }
  async addSession(hash: string, userId: string, created: string, expires: string) { this.run('INSERT INTO sessions VALUES (?,?,?,?)', hash, userId, created, expires); }
  async sessionUser(hash: string, now: string) { const r = this.one('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?', hash, now); return r ? toUser(r) : null; }
  async dropSession(hash: string) { this.run('DELETE FROM sessions WHERE token_hash = ?', hash); }
  async prune(now: string, metricsBefore: string) { this.run('DELETE FROM sessions WHERE expires <= ?', now); this.run('DELETE FROM metrics WHERE day < ?', metricsBefore); }

  async getSave(userId: string) { const r = this.one('SELECT * FROM saves WHERE user_id = ?', userId); return r ? toSave(r) : null; }
  async putSave(userId: string, baseRev: number, profile: Record<string, unknown>, updated: string) {
    const rev = baseRev + 1, body = JSON.stringify({ ...profile, rev });
    const n = baseRev === 0 ? this.run('INSERT INTO saves VALUES (?,1,?,?) ON CONFLICT DO NOTHING', userId, updated, body)
      : this.run('UPDATE saves SET rev = ?, updated = ?, profile = ? WHERE user_id = ? AND rev = ?', rev, updated, body, userId, baseRev);
    return { ok: n === 1, save: await this.getSave(userId) };
  }

  async addReport(r: Omit<Report, 'state' | 'reply'>, userId: string | null) {
    this.run('INSERT INTO map_reports (id, user_id, at, kind, note, lon, lat, src, map_version) VALUES (?,?,?,?,?,?,?,?,?)', r.id, userId, r.at, r.kind, r.note, r.lon, r.lat, r.src, r.mapVersion);
  }
  async listReports(state: ReportState | null, limit: number) { return this.all('SELECT * FROM map_reports WHERE ? IS NULL OR state = ? ORDER BY at DESC LIMIT ?', state, state, limit).map(toReport); }
  async patchReport(id: string, change: { state?: ReportState; reply?: string }, act: Act) {
    return this.tx(() => {
      const r = this.one('SELECT * FROM map_reports WHERE id = ?', id); if (!r) return null;
      const state = change.state ?? r.state, reply = change.reply ?? r.reply;
      this.run('UPDATE map_reports SET state = ?, reply = ? WHERE id = ?', state, reply, id);
      this.log(act, 'report.update', 'report', id, { state: r.state, reply: r.reply }, { state, reply });
      return toReport({ ...r, state, reply });
    });
  }

  private over(id: string) { const r = this.one('SELECT * FROM overrides WHERE id = ? AND deleted = 0', id); return r ? toOverride(r) : null; }
  private saveOver(o: OverrideRow, state: OverrideState, body: Correction, act: Act, action: string): OverrideRow {
    const next = { ...o, state, body, rev: o.rev + 1, updated: act.at };
    // The id can belong to a row that an editor removed. A rollback brings it back.
    this.run('UPDATE overrides SET state = ?, body = ?, rev = ?, updated = ?, deleted = 0 WHERE id = ?', state, JSON.stringify(body), next.rev, act.at, o.id);
    this.log(act, action, 'override', o.id, { state: o.state, body: o.body }, { state, body });
    return next;
  }
  async listOverrides(state: OverrideState | null) { return this.all('SELECT * FROM overrides WHERE deleted = 0 AND (? IS NULL OR state = ?) ORDER BY created DESC, id', state, state).map(toOverride); }
  async getOverride(id: string) { return this.over(id); }
  async createOverride(c: Correction, act: Act) {
    return this.tx(() => {
      this.run(`INSERT INTO overrides (id, state, rev, author_id, created, updated, body) VALUES (?, 'draft', 1, ?, ?, ?, ?)`, c.id, act.actorId, act.at, act.at, JSON.stringify(c));
      this.log(act, 'override.create', 'override', c.id, null, { state: 'draft', body: c });
      return this.over(c.id)!;
    });
  }
  async editOverride(id: string, rev: number, input: CorrectionInput, act: Act) {
    return this.tx(() => {
      const o = this.over(id); if (!o) return no('missing'); if (o.rev !== rev) return no('stale'); if (o.state === 'published') return no('state');
      const { id: i, author, date } = o.body;
      return yes(this.saveOver(o, 'draft', { id: i, ...input, author, date } as Correction, act, 'override.edit'));
    });
  }
  async moveOverride(id: string, rev: number, to: OverrideState, act: Act) {
    return this.tx(() => {
      const o = this.over(id); if (!o) return no('missing'); if (o.rev !== rev) return no('stale'); if (!MOVES[o.state].includes(to)) return no('state');
      return yes(this.saveOver(o, to, o.body, act, `override.${to}`));
    });
  }
  async deleteOverride(id: string, rev: number, act: Act) {
    return this.tx(() => {
      const o = this.over(id); if (!o) return no('missing'); if (o.rev !== rev) return no('stale'); if (o.state === 'published') return no('state');
      this.run('UPDATE overrides SET deleted = 1, rev = rev + 1, updated = ? WHERE id = ?', act.at, id);
      this.log(act, 'override.delete', 'override', id, { state: o.state, body: o.body }, null);
      return yes(null);
    });
  }

  private lastRelease() { const r = this.one('SELECT * FROM correction_releases ORDER BY id DESC LIMIT 1'); return r ? { id: r.id as number, corrections: parse(r.corrections) as Correction[] } : null; }
  private release(kind: CorrectionRelease['kind'], list: Correction[], restores: number | null, act: Act): CorrectionRelease {
    const { id } = this.one('INSERT INTO correction_releases (at, actor_id, kind, reason, restores, corrections) VALUES (?,?,?,?,?,?) RETURNING id', act.at, act.actorId, kind, act.reason, restores, JSON.stringify(list))!;
    this.log(act, `corrections.${kind}`, 'release', String(id), null, { corrections: list.map(c => c.id), restores });
    return this.releases(id)[0];
  }
  private releases(id: number | null) {
    return this.all(`SELECT t.id, t.at, t.kind, t.reason, t.restores, json_array_length(t.corrections) AS n, ${ACTOR} FROM correction_releases t LEFT JOIN users u ON u.id = t.actor_id WHERE ? IS NULL OR t.id = ? ORDER BY t.id DESC`, id, id)
      .map((r): CorrectionRelease => ({ id: r.id, at: r.at, by: r.actor, kind: r.kind, reason: r.reason, restores: r.restores, count: r.n }));
  }
  /** Hand-written corrections in the file become rows, so a publish never drops them. */
  private adopt(list: Correction[], at: string) {
    const act: Act = { actorId: 'system', at, reason: 'Found in data/overrides/corrections.json' };
    for (const c of list) if (!this.one('SELECT 1 FROM overrides WHERE id = ?', c.id)) {
      this.run(`INSERT INTO overrides (id, state, rev, author_id, created, updated, body) VALUES (?, 'published', 1, NULL, ?, ?, ?)`, c.id, at, at, JSON.stringify(c));
      this.log(act, 'override.import', 'override', c.id, null, { state: 'published', body: c });
    }
    if (!this.lastRelease()) this.release('baseline', list, null, { ...act, reason: 'Corrections in place before the first publish' });
  }
  private drift(list: Correction[]) {
    const last = this.lastRelease(); if (!last) return false;
    const now = new Map(list.map(c => [c.id, c]));
    return last.corrections.some(c => !same(now.get(c.id), c));
  }
  async adoptCorrections(file: CorrectionsFile, at: string) { this.tx(() => this.adopt(file.read(), at)); }
  async correctionsDrift(file: CorrectionsFile) { return this.drift(file.read()); }
  async publish(file: CorrectionsFile, acceptDrift: boolean, act: Act) {
    return this.tx(() => {
      const now = file.read(); this.adopt(now, act.at);
      if (!acceptDrift && this.drift(now)) return no('drift');
      const rows = this.all(`SELECT * FROM overrides WHERE deleted = 0 AND state IN ('approved','published') ORDER BY created, id`).map(toOverride), list = rows.map(o => o.body);
      if (rows.every(o => o.state === 'published') && now.length === list.length && list.every(c => now.some(q => same(q, c)))) return no('empty');
      for (const o of rows) if (o.state === 'approved') this.saveOver(o, 'published', o.body, act, 'override.published');
      const rel = this.release('publish', list, null, act);
      file.write(list); // Last step. If it throws, the transaction rolls back.
      return yes(rel);
    });
  }
  async rollback(id: number, file: CorrectionsFile, act: Act) {
    return this.tx(() => {
      const target = this.one('SELECT corrections FROM correction_releases WHERE id = ?', id); if (!target) return no('missing');
      if (this.lastRelease()!.id === id) return no('empty');
      this.adopt(file.read(), act.at);
      const list = parse(target.corrections) as Correction[], keep = new Set(list.map(c => c.id));
      for (const r of this.all(`SELECT * FROM overrides WHERE deleted = 0 AND state = 'published'`)) if (!keep.has(r.id)) this.saveOver(toOverride(r), 'draft', parse(r.body), act, 'override.rolled_back');
      for (const c of list) {
        const o = toOverride(this.one('SELECT * FROM overrides WHERE id = ?', c.id)!), gone = !this.over(c.id);
        if (gone || o.state !== 'published' || !same(o.body, c)) this.saveOver(o, 'published', c, act, 'override.restored');
      }
      const rel = this.release('rollback', list, id, act);
      file.write(list);
      return yes(rel);
    });
  }
  async listCorrectionReleases() { return this.releases(null); }
  async correctionsAt(at: string) {
    const r = this.one('SELECT corrections FROM correction_releases WHERE at <= ? ORDER BY id DESC LIMIT 1', at) ?? this.one('SELECT corrections FROM correction_releases ORDER BY id LIMIT 1');
    return r ? parse(r.corrections) as Correction[] : [];
  }

  async noteMapRelease(version: string, hash: string, manifest: unknown, at: string) { this.run('INSERT INTO map_releases VALUES (?,?,?,?) ON CONFLICT DO NOTHING', version, hash, at, JSON.stringify(manifest)); }
  async listMapReleases() { return this.all('SELECT * FROM map_releases ORDER BY seen DESC, rowid DESC').map((r): MapRelease => ({ version: r.version, seen: r.seen, manifest: parse(r.manifest) })); }

  async listMissions() { return this.all('SELECT * FROM missions ORDER BY id').map(toMission); }
  async putMission(id: string, rev: number, mission: unknown, act: Act) {
    return this.tx(() => {
      const old = this.one('SELECT * FROM missions WHERE id = ?', id);
      if ((old?.rev ?? 0) !== rev) return no(old && rev === 0 ? 'exists' : 'stale');
      this.run('INSERT INTO missions VALUES (?,?,?,?) ON CONFLICT (id) DO UPDATE SET rev = excluded.rev, updated = excluded.updated, body = excluded.body', id, rev + 1, act.at, JSON.stringify(mission));
      this.log(act, old ? 'mission.edit' : 'mission.create', 'mission', id, old ? parse(old.body) : null, mission);
      return yes(toMission(this.one('SELECT * FROM missions WHERE id = ?', id)!));
    });
  }
  async deleteMission(id: string, rev: number, act: Act) {
    return this.tx(() => {
      const old = this.one('SELECT * FROM missions WHERE id = ?', id); if (!old) return no('missing'); if (old.rev !== rev) return no('stale');
      this.run('DELETE FROM missions WHERE id = ?', id); this.log(act, 'mission.delete', 'mission', id, parse(old.body), null);
      return yes(null);
    });
  }

  async getRules(version: string | null) { const r = this.one('SELECT version, body FROM rules_versions WHERE ? IS NULL OR version = ? ORDER BY seq DESC LIMIT 1', version, version); return r ? { version: r.version as string, data: parse(r.body) } : null; }
  async listRules() {
    return this.all(`SELECT t.version, t.at, t.reason, ${ACTOR} FROM rules_versions t LEFT JOIN users u ON u.id = t.actor_id ORDER BY t.seq DESC`)
      .map((r, i): RulesVersion => ({ version: r.version, at: r.at, by: r.actor, reason: r.reason, current: i === 0 }));
  }
  async addRules(version: string, data: unknown, act: Act) {
    return this.tx(() => {
      const last = this.one('SELECT version, body FROM rules_versions ORDER BY seq DESC LIMIT 1');
      if (!this.run('INSERT INTO rules_versions (version, at, actor_id, reason, body) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING', version, act.at, act.actorId, act.reason, JSON.stringify(data))) return no('exists');
      this.log(act, 'rules.version', 'rules', version, last ? { version: last.version } : null, { version });
      return yes({ version, at: act.at, by: '', reason: act.reason, current: true });
    });
  }

  async addMetric(m: Metric) { this.run('INSERT INTO metrics VALUES (?,?,?,?,?,?)', m.day, m.tier, m.renderer, m.fpsP50, m.fpsP5, m.tileLoadMs); }
  async metricsSince(day: string, limit: number) {
    return this.all('SELECT * FROM metrics WHERE day >= ? ORDER BY day DESC LIMIT ?', day, limit).map((r): Metric => ({ day: r.day, tier: r.tier, renderer: r.renderer, fpsP50: r.fps_p50, fpsP5: r.fps_p5, tileLoadMs: r.tile_load_ms }));
  }

  async audit(q: { entity?: string; entityId?: string; before?: number; limit: number }) {
    const e = q.entity ?? null, i = q.entityId ?? null, b = q.before ?? null;
    return this.all(`SELECT t.*, ${ACTOR} FROM audit t LEFT JOIN users u ON u.id = t.actor_id WHERE (? IS NULL OR t.entity = ?) AND (? IS NULL OR t.entity_id = ?) AND (? IS NULL OR t.id < ?) ORDER BY t.id DESC LIMIT ?`, e, e, i, i, b, b, q.limit)
      .map((r): AuditRow => ({ id: r.id, at: r.at, actor: r.actor, actorId: r.actor_id, action: r.action, entity: r.entity, entityId: r.entity_id, before: parse(r.before), after: parse(r.after), reason: r.reason }));
  }
}
