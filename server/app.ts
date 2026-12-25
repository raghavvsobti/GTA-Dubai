import { createHash, createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import { checkPassword, cleanName, cleanRecovery, deviceName, hashPassword, hashRecovery, hashToken, newRecovery, newToken, passwordProblem, sameHash } from '#auth';
import type { Config } from '#config';
import { checkMetric, checkMission, checkProfile, checkReport, checkRules, isObj, newer, slug, TIERS, type Obj } from '#content';
import { checkCorrection, type Correction, type CorrectionInput } from '#corrections';
import { correctionsFile, CorrectionsFileError } from '#corrections-file';
import { HttpError, invalid, RateLimiter, readJson, sendJson } from '#http';
import { rebuildCommands } from '#rebuild';
import { safeSegments, sendFile } from '#static';
import type { Act, OverrideState, ReportState, Result, Role, Storage, User } from '#storage';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR, SAVE = 512 * 1024;
const RANK: Record<Role, number> = { player: 0, editor: 1, admin: 2 };
const STATES: OverrideState[] = ['draft', 'approved', 'rejected', 'published'], REPORT_STATES: ReportState[] = ['open', 'confirmed', 'resolved', 'rejected'];

interface Ctx { req: IncomingMessage; res: ServerResponse; ip: string; url: URL; p: Record<string, string>; user: User | null; token: string; body: Obj; iso: string }
type Handler = (c: Ctx) => Promise<unknown>;
interface Route { method: string; parts: string[]; role: Role | null; limit: number; run: Handler }
export interface App { server: Server; storage: Storage; /** answers one request, for hosts with their own server */ handle(req: IncomingMessage, res: ServerResponse): Promise<void>; listen(): Promise<number>; close(): Promise<void> }

const hidden = (v: unknown) => typeof v === 'string' && v.length <= 1000 ? v : '';

export async function createApp(cfg: Config, db: Storage): Promise<App> {
  const flood = new RateLimiter(cfg.now), file = correctionsFile(cfg.corrections);
  const iso = () => new Date(cfg.now()).toISOString(), routes: Route[] = [];
  const decoy = hashPassword(newToken(), cfg.cost);

  // Rules and corrections that already sit in the repository are the starting point.
  if (cfg.files) try { await db.adoptCorrections(file, iso()); } catch (e) { if (!(e instanceof CorrectionsFileError)) throw e; console.warn(e.message); }
  const seedRules = async () => {
    try {
      const seed = cfg.rules ?? JSON.parse(readFileSync(cfg.rulesFile, 'utf8')), known = await db.getRules(String(seed.version));
      if (!known) await db.addRules(String(seed.version), seed, { actorId: 'system', at: iso(), reason: 'Imported from data/rules' });
      else if (JSON.stringify(known.data) !== JSON.stringify(seed)) console.warn(`Rules ${seed.version} in data/rules differ from the stored version. Raise the version number to import them.`);
    } catch (e) { console.warn(`Rules file not imported: ${(e as Error).message}`); }
  };
  // A serverless instance starts often and for one request, so it reads the rules only when someone asks for them.
  let seeded: Promise<void> | null = null; const rulesReady = () => seeded ??= seedRules(); if (cfg.files) await rulesReady();

  const on = (method: string, path: string, role: Role | null, run: Handler, limit = 32 * 1024) => routes.push({ method, parts: path.split('/').filter(Boolean), role, limit, run });
  const slow = (s: number) => { if (s) throw new HttpError(429, 'rate_limited', 'Too many attempts. Try again later.', { retryAfter: s }); };
  /** The database counts, so a limit holds across restarts and server instances. It stores a keyed hash, not the address or the name. */
  const limitKey = (key: string) => createHmac('sha256', cfg.secret).update(key).digest('base64url').slice(0, 27);
  const spend = async (key: string, max: number, windowMs: number) => slow(await db.take(limitKey(key), max, windowMs, cfg.now()));
  const act = (c: Ctx): Act => {
    const reason = hidden(c.body.reason).trim(); if (reason.length < 5) throw invalid(['reason is required, 5 to 1000 characters.']);
    return { actorId: c.user!.id, at: c.iso, reason };
  };
  const rev = (c: Ctx, k = 'rev') => { const v = c.body[k]; if (!Number.isSafeInteger(v) || (v as number) < 0) throw invalid([`${k} must be the revision you last read.`]); return v as number; };
  const done = <T>(r: Result<T>): T => {
    if (r.ok) return r.value;
    if (r.why === 'missing') throw new HttpError(404, 'not_found', 'This does not exist.');
    if (r.why === 'stale') throw new HttpError(409, 'stale', 'Someone changed this after you opened it. Reload and try again.');
    if (r.why === 'exists') throw new HttpError(409, 'exists', 'This id or version already exists.');
    if (r.why === 'empty') throw new HttpError(409, 'nothing_to_do', 'There is no change to release.');
    if (r.why === 'drift') throw new HttpError(409, 'file_drift', 'corrections.json was edited by hand after the last release. Send acceptDrift to replace those edits.');
    throw new HttpError(409, 'state', 'The current state does not allow this.');
  };
  const count = (c: Ctx, k: string, def: number, max: number) => { const v = Number(c.url.searchParams.get(k) ?? def); return Number.isInteger(v) && v > 0 ? Math.min(v, max) : def; };
  const oneOf = <T extends string>(v: string | null, list: T[]): T | null => { if (v === null) return null; if (!list.includes(v as T)) throw invalid([`state must be one of ${list.join(', ')}.`]); return v as T; };
  let tidied = 0;
  const tidy = async () => { tidied = cfg.now(); flood.sweep(); await db.prune(iso(), new Date(cfg.now() - 90 * DAY).toISOString().slice(0, 10)).catch(e => console.error('Clean-up failed:', e.message)); };
  const startSession = async (c: Ctx, user: User) => {
    const token = newToken(), expires = new Date(cfg.now() + (user.role === 'player' ? 30 * DAY : 12 * HOUR)).toISOString();
    await db.addSession({ tokenHash: hashToken(token), userId: user.id, id: randomUUID(), device: deviceName(c.req.headers['user-agent']), created: iso(), expires });
    if (cfg.now() - tidied > HOUR) await tidy();
    return { token, expires, user: { name: user.name, role: user.role } };
  };
  const verify = async (c: Ctx, name: string | null): Promise<User> => {
    const who = `fail:${name ?? ''}`, password = typeof c.body.password === 'string' && c.body.password.length <= 200 ? c.body.password : '';
    // Counted before the slow hash, so parallel guesses cannot slip through.
    await spend(`login:${c.ip}`, 30, 15 * MIN); await spend(who, 10, 15 * MIN);
    const found = name ? await db.findLogin(name) : null, other = await decoy;
    // An unknown name costs the same time as a wrong password.
    if (!await checkPassword(password, found?.hash ?? other) || !found) throw new HttpError(401, 'login_failed', 'The username or password is not correct.');
    await db.clearLimit(limitKey(who));
    return found.user;
  };
  const goodPassword = async (v: unknown, name: string) => { const bad = passwordProblem(v, name); if (bad) throw invalid([bad]); return hashPassword(v as string, cfg.cost); };

  on('GET', 'health', null, async () => ({ ok: true }));

  on('POST', 'auth/register', null, async c => {
    await spend(`register:${c.ip}`, 10, HOUR);
    const name = cleanName(c.body.username); if (!name) throw invalid(['The username needs 3 to 24 letters, digits, - or _.']);
    const hash = await goodPassword(c.body.password, name), recovery = newRecovery(), user: User = { id: randomUUID(), name, role: 'player', created: c.iso };
    if (!await db.createUser(user, hash, hashRecovery(recovery))) throw new HttpError(409, 'name_unavailable', 'This username is not available.');
    c.res.statusCode = 201; return { ...await startSession(c, user), recovery };
  });
  on('POST', 'auth/login', null, async c => startSession(c, await verify(c, cleanName(c.body.username))));
  on('POST', 'auth/logout', 'player', async c => { await db.dropSession(hashToken(c.token)); });
  on('POST', 'auth/recover', null, async c => {
    const name = cleanName(c.body.username), code = cleanRecovery(c.body.code), who = `recover-name:${name ?? ''}`;
    await spend(`recover:${c.ip}`, 10, 15 * MIN); await spend(who, 10, 15 * MIN);
    // Checked before the account is looked up, so the answer says nothing about it.
    const bad = passwordProblem(c.body.password, name ?? '\0'); if (bad) throw invalid([bad]);
    const wrong = new HttpError(401, 'recover_failed', 'The username or the recovery code is not correct.'), found = name ? await db.findLogin(name) : null;
    if (!sameHash(hashRecovery(code), found?.recovery ?? hashToken('')) || !found?.recovery) throw wrong;
    const recovery = newRecovery();
    if (!await db.setPassword(found.user.id, await hashPassword(c.body.password as string, cfg.cost), { recovery: { was: found.recovery, now: hashRecovery(recovery) } })) throw wrong;
    await db.clearLimit(limitKey(who)); await db.clearLimit(limitKey(`fail:${name}`));
    return { ...await startSession(c, found.user), recovery };
  });
  on('GET', 'account', 'player', async c => ({ name: c.user!.name, role: c.user!.role, created: c.user!.created }));
  on('POST', 'account/password', 'player', async c => {
    const name = c.user!.name, bad = passwordProblem(c.body.next, name); if (bad) throw invalid([bad]);
    await verify(c, name); await db.setPassword(c.user!.id, await hashPassword(c.body.next as string, cfg.cost), { keep: hashToken(c.token) });
  });
  on('POST', 'account/recovery', 'player', async c => { await verify(c, c.user!.name); const recovery = newRecovery(); await db.setRecovery(c.user!.id, hashRecovery(recovery)); return { recovery }; });
  on('GET', 'account/sessions', 'player', async c => ({ sessions: await db.listSessions(c.user!.id, hashToken(c.token), c.iso) }));
  on('DELETE', 'account/sessions/:id', 'player', async c => { if (!await db.endSession(c.user!.id, c.p.id)) throw new HttpError(404, 'not_found', 'This does not exist.'); });
  on('DELETE', 'account/sessions', 'player', async c => ({ ended: await db.endSessions(c.user!.id, hashToken(c.token)) }));
  on('GET', 'account/export', 'player', async c => {
    c.res.setHeader('Content-Disposition', 'attachment; filename="drive-dubai-account.json"');
    return { account: { name: c.user!.name, role: c.user!.role, created: c.user!.created }, ...await db.exportUser(c.user!.id) };
  });
  on('DELETE', 'account', 'player', async c => {
    await verify(c, c.user!.name);
    if (c.user!.role === 'admin' && await db.countAdmins() < 2) throw new HttpError(409, 'last_admin', 'This is the last admin account. Create another admin first.');
    await db.deleteUser(c.user!.id);
  });

  on('GET', 'save', 'player', async c => await db.getSave(c.user!.id) ?? { rev: 0, updated: null, profile: null });
  on('PUT', 'save', 'player', async c => {
    await spend(`save:${c.user!.id}`, 120, HOUR);
    const base = rev(c), err = checkProfile(c.body.profile); if (err.length) throw invalid(err);
    if (Buffer.byteLength(JSON.stringify(c.body.profile)) > SAVE) throw new HttpError(413, 'too_large', 'The profile is larger than 512 KB.');
    const r = await db.putSave(c.user!.id, base, c.body.profile as Obj, c.iso);
    if (!r.ok) throw new HttpError(409, 'conflict', 'The server has a newer save. Merge it and send the result.', { save: r.save ?? { rev: 0, updated: null, profile: null } });
    return { rev: r.save!.rev, updated: r.save!.updated };
  }, SAVE + 1024);

  on('POST', 'map-reports', null, async c => {
    await spend(`report:${c.ip}`, 10, 10 * MIN); await spend(`report-day:${c.ip}`, 50, DAY);
    const err = checkReport(c.body); if (err.length) throw invalid(err);
    const b = c.body, id = randomUUID();
    await db.addReport({ id, at: c.iso, kind: b.kind as string, note: (b.note as string | undefined ?? '').trim(), lon: b.lon as number, lat: b.lat as number, src: b.src as string | undefined ?? null, mapVersion: b.mapVersion as string }, c.user?.id ?? null);
    c.res.statusCode = 201; return { id };
  }, 4096);
  on('GET', 'map-reports', 'admin', async c => ({ reports: await db.listReports(oneOf(c.url.searchParams.get('state'), REPORT_STATES), count(c, 'limit', 200, 1000)) }));
  on('PATCH', 'map-reports/:id', 'admin', async c => {
    const state = c.body.state === undefined ? undefined : oneOf(String(c.body.state), REPORT_STATES)!, reply = c.body.reply;
    if (reply !== undefined && !(typeof reply === 'string' && reply.length <= 1000)) throw invalid(['reply must be text of at most 1000 characters.']);
    if (state === undefined && reply === undefined) throw invalid(['Send state or reply.']);
    const r = await db.patchReport(c.p.id, { state, reply }, act(c)); if (!r) throw new HttpError(404, 'not_found', 'This does not exist.');
    return r;
  });

  const correction = (c: Ctx): CorrectionInput => { const err = checkCorrection(c.body.correction); if (err.length) throw invalid(err); return c.body.correction as CorrectionInput; };
  on('GET', 'overrides', 'editor', async c => ({ overrides: await db.listOverrides(oneOf(c.url.searchParams.get('state'), STATES)) }));
  on('POST', 'overrides', 'editor', async c => {
    const input = correction(c), { op, ...rest } = input;
    const full: Correction = { id: `c-${randomUUID()}`, op, ...rest, author: c.user!.name, date: c.iso.slice(0, 10) };
    c.res.statusCode = 201; return db.createOverride(full, { actorId: c.user!.id, at: c.iso, reason: input.reason });
  });
  on('GET', 'overrides/:id', 'editor', async c => {
    const override = await db.getOverride(c.p.id); if (!override) throw new HttpError(404, 'not_found', 'This does not exist.');
    return { override, history: await db.audit({ entity: 'override', entityId: c.p.id, limit: 200 }) };
  });
  on('PUT', 'overrides/:id', 'editor', async c => done(await db.editOverride(c.p.id, rev(c), correction(c), act(c))));
  on('PATCH', 'overrides/:id', 'admin', async c => done(await db.moveOverride(c.p.id, rev(c), oneOf(String(c.body.state), STATES)!, act(c))));
  on('DELETE', 'overrides/:id', 'editor', async c => {
    const o = await db.getOverride(c.p.id);
    if (o && o.authorId !== c.user!.id && c.user!.role !== 'admin') throw new HttpError(403, 'forbidden', 'Only the author or an admin can delete this.');
    done(await db.deleteOverride(c.p.id, rev(c), act(c)));
  });
  const needFiles = () => { if (!cfg.files) throw new HttpError(501, 'needs_files', 'This server has no map files. Do this on the computer that builds the map.'); };
  on('POST', 'publish', 'admin', async c => { needFiles(); c.res.statusCode = 201; return { release: done(await db.publish(file, c.body.acceptDrift === true, act(c))), rebuild: await rebuild() }; });
  on('POST', 'rollback', 'admin', async c => { needFiles(); c.res.statusCode = 201; return { release: done(await db.rollback(rev(c, 'release'), file, act(c))), rebuild: await rebuild() }; });

  const manifest = async () => {
    if (!cfg.files) return null;
    try {
      const path = join(cfg.world, 'manifest.json'), raw = await readFile(path, 'utf8'), m = JSON.parse(raw) as Obj, built = (await stat(path)).mtime.toISOString();
      if (typeof m.map_version !== 'string') return null;
      const { tiles, ...rest } = m;
      await db.noteMapRelease(m.map_version, createHash('sha256').update(raw).digest('hex'), { ...rest, tiles: Array.isArray(tiles) ? tiles.length : null, built }, iso());
      return { version: m.map_version, built };
    } catch { return null; }
  };
  const rebuild = async () => { const m = await manifest(); return rebuildCommands(m ? await db.correctionsAt(m.built) : [], await db.correctionsAt('9999')); };
  on('GET', 'releases', 'editor', async () => {
    const current = await manifest(); let fileDrift = false, fileError = '';
    if (cfg.files) try { fileDrift = await db.correctionsDrift(file); } catch (e) { if (!(e instanceof CorrectionsFileError)) throw e; fileError = e.message; }
    const live = new Set((await db.correctionsAt('9999')).map(c => c.id)), published = (await db.listOverrides('published')).length;
    return {
      map: (await db.listMapReleases()).map((r, i) => ({ version: r.version, seen: r.seen, current: i === 0 && current?.version === r.version, ...pickManifest(r.manifest as Obj) })),
      corrections: await db.listCorrectionReleases(), pending: { approved: (await db.listOverrides('approved')).length, withdrawn: live.size - published }, files: cfg.files, fileDrift, fileError, rebuild: cfg.files ? await rebuild() : [],
    };
  });

  on('GET', 'missions', null, async () => ({ missions: await db.listMissions() }));
  on('GET', 'missions/:id', 'editor', async c => {
    const m = (await db.listMissions()).find(q => q.id === c.p.id); if (!m) throw new HttpError(404, 'not_found', 'This does not exist.');
    return { ...m, history: await db.audit({ entity: 'mission', entityId: m.id, limit: 100 }) };
  });
  on('PUT', 'missions/:id', 'editor', async c => {
    const m = c.body.mission, err = checkMission(m); if (isObj(m) && slug(m.id) && m.id !== c.p.id) err.push('mission.id must match the address.');
    if (err.length) throw invalid(err);
    return done(await db.putMission(c.p.id, rev(c), m, act(c)));
  }, 64 * 1024);
  on('DELETE', 'missions/:id', 'editor', async c => { done(await db.deleteMission(c.p.id, rev(c), act(c))); });

  const rules = async (c: Ctx, version: string | null) => { await rulesReady(); const r = await db.getRules(version); if (!r) throw new HttpError(404, 'not_found', 'This does not exist.'); void c; return r.data; };
  on('GET', 'rules', null, c => rules(c, null));
  on('GET', 'rules/versions', 'editor', async () => { await rulesReady(); return { versions: await db.listRules() }; });
  on('GET', 'rules/versions/:version', null, c => rules(c, c.p.version));
  on('PUT', 'rules', 'admin', async c => {
    needFiles();
    const why = act(c), data = c.body.rules, r = await checkRules(data ?? null, cfg.rulesScript); if (r.errors.length) throw invalid(r.errors.slice(0, 100));
    const version = (data as Obj).version as string, last = await db.getRules(null);
    if (last && !newer(version, last.version)) throw new HttpError(409, 'version', `The version must be higher than ${last.version}.`);
    const v = done(await db.addRules(version, data, why));
    return { version: v.version, at: v.at, warnings: r.warnings };
  }, 2 * 1024 * 1024);

  on('POST', 'metrics', null, async c => {
    await spend(`metrics:${c.ip}`, 30, 10 * MIN);
    const err = checkMetric(c.body); if (err.length) throw invalid(err);
    const b = c.body;
    await db.addMetric({ day: c.iso.slice(0, 10), tier: b.tier as string, renderer: (b.renderer as string).replace(/[^\x20-\x7e]/g, '').slice(0, 120), fpsP50: b.fpsP50 as number, fpsP5: b.fpsP5 as number, tileLoadMs: b.tileLoadMs as number });
  }, 2048);
  on('GET', 'metrics', 'admin', async c => {
    const days = count(c, 'days', 30, 90), rows = await db.metricsSince(new Date(cfg.now() - days * DAY).toISOString().slice(0, 10), 50000);
    const sum = (list: typeof rows) => ({ samples: list.length, fpsP50: median(list.map(r => r.fpsP50)), fpsP5: median(list.map(r => r.fpsP5)), tileLoadMs: median(list.map(r => r.tileLoadMs)), under30: list.length ? list.filter(r => r.fpsP5 < 30).length / list.length : 0 });
    const by = new Map<string, typeof rows>(); for (const r of rows) by.set(r.renderer, [...by.get(r.renderer) ?? [], r]);
    return { days, all: sum(rows), tiers: TIERS.map(tier => ({ tier, ...sum(rows.filter(r => r.tier === tier)) })), renderers: [...by].map(([renderer, l]) => ({ renderer, ...sum(l) })).sort((x, y) => y.samples - x.samples).slice(0, 30) };
  });

  on('GET', 'audit', 'admin', async c => {
    const q = c.url.searchParams, before = Number(q.get('before'));
    return { entries: await db.audit({ entity: q.get('entity') ?? undefined, entityId: q.get('id') ?? undefined, before: Number.isSafeInteger(before) && before > 0 ? before : undefined, limit: count(c, 'limit', 100, 500) }) };
  });

  const match = (method: string, segs: string[]) => {
    let other = false;
    // Fixed paths win over paths with a parameter.
    for (const r of [...routes].sort((a, b) => +a.parts.some(p => p[0] === ':') - +b.parts.some(p => p[0] === ':'))) {
      if (r.parts.length !== segs.length || !r.parts.every((p, i) => p[0] === ':' || p === segs[i])) continue;
      if (r.method !== method) { other = true; continue; }
      return { route: r, p: Object.fromEntries(r.parts.flatMap((p, i) => p[0] === ':' ? [[p.slice(1), segs[i]]] : [])) };
    }
    throw other ? new HttpError(405, 'method', 'This method is not supported here.') : new HttpError(404, 'not_found', 'This does not exist.');
  };
  const clientIp = (req: IncomingMessage) => {
    let ip = req.socket.remoteAddress ?? ''; if (cfg.trustProxy) ip = String(req.headers['x-forwarded-for'] ?? '').split(',').pop()!.trim() || ip;
    ip = ip.replace(/^::ffff:/, ''); return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
  };

  async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
    const origin = req.headers.origin;
    res.setHeader('Vary', 'Origin'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    if (origin && cfg.cors.includes(origin)) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Access-Control-Expose-Headers', 'Retry-After'); }
    if (req.method === 'OPTIONS') {
      if (origin && cfg.cors.includes(origin)) { res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE'); res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type'); res.setHeader('Access-Control-Max-Age', '600'); }
      return sendJson(res, 204, undefined);
    }
    const segs = safeSegments(url.pathname.slice('/api/v1'.length)); if (!segs) throw new HttpError(404, 'not_found', 'This does not exist.');
    const ip = clientIp(req); slow(flood.blocked(`all:${ip}`, 600)); flood.hit(`all:${ip}`, MIN);
    const { route, p } = match(req.method ?? 'GET', segs), c: Ctx = { req, res, ip, url, p, user: null, token: '', body: {}, iso: iso() };
    c.token = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? '')?.[1] ?? '';
    if (c.token) c.user = await db.sessionUser(hashToken(c.token), c.iso);
    // Checked before the body is read, so a stranger cannot make the server parse large bodies.
    if (route.role) {
      if (!c.user) throw new HttpError(401, 'sign_in', 'Sign in first.');
      if (RANK[c.user.role] < RANK[route.role]) throw new HttpError(403, 'forbidden', 'Your account does not allow this.');
    }
    if (route.method !== 'GET' && route.parts.at(-1) !== 'logout') c.body = await readJson(req, route.limit);
    const out = await route.run(c);
    sendJson(res, out === undefined ? 204 : res.statusCode, out);
  }

  async function page(req: IncomingMessage, res: ServerResponse, url: URL) {
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'method', 'This method is not supported here.');
    res.setHeader('Content-Security-Policy', cfg.csp); res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
    if (url.pathname === '/admin') { res.writeHead(308, { Location: '/admin/' }); return void res.end(); }
    const segs = safeSegments(url.pathname), world = segs?.[0] === 'world';
    if (!segs || !await sendFile(req, res, world ? cfg.world : cfg.dist, world ? segs.slice(1) : segs, world && url.searchParams.has('v'))) throw new HttpError(404, 'not_found', 'This does not exist.');
  }

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const t = cfg.now(); let path = '';
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'same-origin'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    try {
      let url: URL; try { url = new URL(`http://x${(req.url ?? '/').replace(/^\/+/, '/')}`); } catch { throw new HttpError(400, 'url', 'The address is not valid.'); }
      path = url.pathname;
      await (path === '/api/v1' || path.startsWith('/api/') ? path.startsWith('/api/v1/') ? api(req, res, url) : Promise.reject(new HttpError(404, 'not_found', 'This does not exist.')) : cfg.files ? page(req, res, url) : Promise.reject(new HttpError(404, 'not_found', 'This does not exist.')));
    } catch (e) {
      const known = e instanceof HttpError ? e : e instanceof CorrectionsFileError ? new HttpError(409, 'corrections_file', e.message) : null, id = randomUUID().slice(0, 8);
      if (!known) console.error(`[${id}]`, (e as Error)?.stack ?? e, (e as { code?: string })?.code ?? '');
      if (res.headersSent) { res.destroy(); return; }
      if (known?.extra.retryAfter) res.setHeader('Retry-After', String(known.extra.retryAfter));
      if (!req.complete) res.setHeader('Connection', 'close');
      sendJson(res, known?.status ?? 500, { error: known ? { code: known.code, message: known.message, ...known.extra } : { code: 'internal', message: 'The server could not do this.', id } });
    } finally { if (cfg.log) console.log(iso(), req.method, path.replace(/[^\x20-\x7e]/g, '?').slice(0, 200), res.statusCode, `${cfg.now() - t}ms`); }
  };
  const server = createServer({ requestTimeout: 30000, headersTimeout: 10000, maxHeaderSize: 16384 }, (req, res) => { void handle(req, res); });

  let timer: NodeJS.Timeout | undefined;
  if (cfg.files) { void tidy(); await manifest(); timer = setInterval(() => void tidy(), HOUR); timer.unref(); }
  return {
    server, storage: db, handle,
    listen: () => new Promise((ok, fail) => { server.once('error', fail); server.listen(cfg.port, cfg.host, () => ok((server.address() as { port: number }).port)); }),
    close: () => new Promise((ok, fail) => { clearInterval(timer); server.close(() => { db.close().then(ok, fail); }); server.closeAllConnections(); }),
  };
}

const median = (v: number[]) => { if (!v.length) return null; const s = v.sort((a, b) => a - b), m = s.length >> 1; return Math.round((s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) * 10) / 10; };
const pickManifest = (m: Obj) => ({ imported: m.imported ?? null, built: m.built ?? null, sources: m.sources ?? [], validation: m.validation ?? 'unknown', coverage: m.coverage ?? {}, known: m.known ?? [], tiles: m.tiles ?? null, bytes: m.bytes ?? null });
