/** Checks for profiles, missions, map reports, metrics and rules files. */
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inUae } from '#geo';

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const text = (v: unknown, lo: number, hi: number): v is string => typeof v === 'string' && v.trim().length >= lo && v.length <= hi && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
const texts = (v: unknown, n: number, hi: number) => Array.isArray(v) && v.length <= n && v.every(t => text(t, 1, hi));

/** Light structural check. The server stores the profile and does not trust any value in it. */
export function checkProfile(p: unknown): string[] {
  if (!isObj(p)) return ['profile must be an object.'];
  const err: string[] = [];
  for (const k of ['id', 'updated']) if (!text(p[k], 1, 64)) err.push(`profile.${k} must be text.`);
  if (typeof p.updated === 'string' && Number.isNaN(Date.parse(p.updated))) err.push('profile.updated must be a date.');
  if (p.name !== undefined && !(typeof p.name === 'string' && p.name.length <= 80)) err.push('profile.name must be text of at most 80 characters.');
  for (const k of ['xp', 'level', 'money', 'distance']) if (!num(p[k], 0, 1e12)) err.push(`profile.${k} must be a number of 0 or more.`);
  for (const k of ['cars', 'properties', 'commutes', 'saved', 'recent', 'history', 'discovered']) if (!Array.isArray(p[k])) err.push(`profile.${k} must be a list.`);
  for (const k of ['achievements', 'skills', 'districts', 'roads', 'missionsDone', 'streak']) if (!isObj(p[k])) err.push(`profile.${k} must be an object.`);
  if (p.story != null && !(isObj(p.story) && typeof p.story.beat === 'string' && isObj(p.story.done))) err.push('profile.story must be a story or null.');
  return err;
}

const MODES = ['free', 'navigate', 'commute', 'school', 'assessment', 'mission', 'memory', 'hazard', 'parking', 'explore'];
const KINDS = ['journey', 'lesson', 'assessment', 'hazard', 'parking', 'daily', 'weekly'];
const WEATHER = ['clear', 'clouds', 'overcast', 'drizzle', 'rain', 'storm', 'haze', 'fog', 'dust', 'sandstorm'];
const DENSITY = ['empty', 'light', 'normal', 'peak', 'jam'];
const MISSION_KEYS = ['id', 'title', 'mode', 'from', 'to', 'via', 'brief', 'objectives', 'hazards', 'reward', 'level', 'kind', 'weather', 'time', 'density'];
export const slug = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9][a-z0-9_-]{1,63}$/.test(v);

export function checkMission(m: unknown): string[] {
  if (!isObj(m)) return ['mission must be an object.'];
  const err: string[] = [];
  for (const k of Object.keys(m)) if (!MISSION_KEYS.includes(k)) err.push(`${k.slice(0, 40)} is not a mission field.`);
  if (!slug(m.id)) err.push('id must use lower case letters, digits, - and _.');
  if (!text(m.title, 2, 120)) err.push('title is required, 2 to 120 characters.');
  if (!text(m.brief, 1, 2000)) err.push('brief is required, at most 2000 characters.');
  if (!MODES.includes(m.mode as string)) err.push(`mode must be one of ${MODES.join(', ')}.`);
  if (!KINDS.includes(m.kind as string)) err.push(`kind must be one of ${KINDS.join(', ')}.`);
  const place = (p: unknown, at: string) => {
    if (!isObj(p)) return void err.push(`${at} must be a place.`);
    if (!text(p.name, 1, 120)) err.push(`${at}.name is required.`);
    if (!text(p.kind, 1, 40)) err.push(`${at}.kind is required.`);
    for (const k of ['x', 'y']) if (!num(p[k], -120000, 120000)) err.push(`${at}.${k} must be world metres.`);
    for (const k of ['ar', 'district']) if (p[k] !== undefined && !(typeof p[k] === 'string' && (p[k] as string).length <= 120)) err.push(`${at}.${k} must be text.`);
  };
  place(m.from, 'from'); place(m.to, 'to');
  if (m.via !== undefined) { if (Array.isArray(m.via) && m.via.length <= 20) m.via.forEach((p, i) => place(p, `via ${i + 1}`)); else err.push('via must be a list of at most 20 places.'); }
  if (!texts(m.objectives, 20, 300)) err.push('objectives must be a list of at most 20 lines.');
  if (!texts(m.hazards, 20, 300)) err.push('hazards must be a list of at most 20 lines.');
  if (!num(m.reward, 0, 1e6)) err.push('reward must be 0 to 1,000,000.');
  if (!num(m.level, 0, 200)) err.push('level must be 0 to 200.');
  if (m.weather !== undefined && !WEATHER.includes(m.weather as string)) err.push(`weather must be one of ${WEATHER.join(', ')}.`);
  if (m.density !== undefined && !DENSITY.includes(m.density as string)) err.push(`density must be one of ${DENSITY.join(', ')}.`);
  if (m.time !== undefined && !num(m.time, 0, 24)) err.push('time must be an hour from 0 to 24.');
  return err;
}

export function checkReport(r: unknown): string[] {
  if (!isObj(r)) return ['The report must be an object.'];
  const err: string[] = [];
  if (typeof r.kind !== 'string' || !/^[a-z][a-z0-9_-]{0,31}$/.test(r.kind)) err.push('kind must be a short lower case word.');
  if (r.note !== undefined && !(r.note === '' || text(r.note, 0, 500))) err.push('note must be text of at most 500 characters.');
  if (typeof r.lon !== 'number' || typeof r.lat !== 'number' || !inUae(r.lon, r.lat)) err.push('lon and lat must be inside the UAE.');
  if (r.src !== undefined && !(typeof r.src === 'string' && /^[\w:.@\- ]{2,120}$/.test(r.src))) err.push('src must be a source id.');
  if (typeof r.mapVersion !== 'string' || !/^[\w.\-]{1,32}$/.test(r.mapVersion)) err.push('mapVersion is required.');
  return err;
}

export const TIERS = ['low', 'medium', 'high', 'ultra'];
export function checkMetric(m: unknown): string[] {
  if (!isObj(m)) return ['The sample must be an object.'];
  const err: string[] = [];
  if (m.optIn !== true) err.push('optIn must be true. Send samples only after the player agrees.');
  for (const k of Object.keys(m)) if (!['optIn', 'fpsP50', 'fpsP5', 'tier', 'renderer', 'tileLoadMs', 'mapVersion'].includes(k)) err.push(`${k.slice(0, 40)} is not accepted.`);
  if (!num(m.fpsP50, 0, 1000)) err.push('fpsP50 must be 0 to 1000.');
  if (!num(m.fpsP5, 0, 1000)) err.push('fpsP5 must be 0 to 1000.');
  if (!TIERS.includes(m.tier as string)) err.push(`tier must be one of ${TIERS.join(', ')}.`);
  if (typeof m.renderer !== 'string') err.push('renderer must be text.');
  if (!num(m.tileLoadMs, 0, 600000)) err.push('tileLoadMs must be 0 to 600000.');
  if (m.mapVersion !== undefined && !(typeof m.mapVersion === 'string' && /^[\w.\-]{1,32}$/.test(m.mapVersion))) err.push('mapVersion is not valid.');
  return err;
}

/** Runs scripts/validate-rules.mjs on the candidate, so the API and the command line can never disagree. */
export async function checkRules(rules: unknown, script: string): Promise<{ errors: string[]; warnings: string[] }> {
  const dir = await mkdtemp(join(tmpdir(), 'dd-rules-')), file = join(dir, 'rules.json');
  try {
    await writeFile(file, JSON.stringify(rules));
    return await new Promise((done, fail) => execFile(process.execPath, [script, file], { timeout: 15000, maxBuffer: 4 << 20 }, (error, _out, stderr) => {
      const lines = (p: string) => stderr.split('\n').filter(l => l.startsWith(p)).map(l => l.slice(p.length));
      const errors = lines('error: ');
      if (error && !errors.length) fail(new Error(`rules validator failed: ${stderr.slice(0, 300)}`)); else done({ errors, warnings: lines('warning: ') });
    }));
  } finally { await rm(dir, { recursive: true, force: true }); }
}
export const semver = (v: string) => v.split('.').map(Number) as [number, number, number];
export const newer = (a: string, b: string) => { const x = semver(a), y = semver(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
