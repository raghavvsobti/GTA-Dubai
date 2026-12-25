/** Checks for map corrections. No Node imports: the admin page runs the same checks before it sends anything. */
export type LonLat = [lon: number, lat: number];
export interface EdgeSet { lanes?: [forward: number, back: number]; speed?: number; lane_width?: number; turn_lanes?: string; turn_lanes_back?: string }
/** A rule for a named road inside a box. It changes estimates, and mapped limits that are older than `before`. */
export interface RoadSpec { name: string; ref?: string; box: [west: number, south: number, east: number, north: number]; before?: string; was?: number }
export interface LandmarkSpec { action: 'place' | 'remove'; name: string; name_ar?: string; rot?: number; size?: [length: number, width: number]; height?: number }
export interface SignSpec { action: 'place' | 'remove'; kind: typeof SIGN_KINDS[number]; heading?: number; value?: string }
export interface Correction {
  id: string; op: typeof OPS[number]; src?: string; near?: LonLat; all?: boolean; road?: RoadSpec; set?: EdgeSet; to_src?: string; to_near?: LonLat;
  landmark?: LandmarkSpec; sign?: SignSpec; author: string; date: string; reason: string; evidence: string;
}
/** What an editor sends. The server adds id, author and date. */
export type CorrectionInput = Omit<Correction, 'id' | 'author' | 'date'>;

export const OPS = ['edge.set', 'edge.close', 'ban.add', 'landmark', 'sign'] as const;
/** The map build applies these. */
export const PIPELINE_OPS: readonly string[] = OPS;
export const SIGN_KINDS = ['speed_limit', 'stop', 'give_way', 'no_entry', 'no_u_turn', 'no_parking', 'direction', 'lane_use', 'toll', 'parking', 'warning', 'other'] as const;
export const TURNS = ['left', 'slight_left', 'sharp_left', 'through', 'right', 'slight_right', 'sharp_right', 'reverse', 'merge_to_left', 'merge_to_right', 'none'] as const;
// See docs/MAP_LICENSING.md. We may not measure or copy from these.
const BLOCKED = /\b(google\s*(maps?|earth|street\s*view)|street\s*view|goo\.gl|maps\.google|google\.[a-z.]+\/maps|waze|mapbox|tomtom|here\s*maps|wego\.here|here\.com)\b/i;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const int = (v: unknown, lo: number, hi: number): v is number => num(v, lo, hi) && Number.isInteger(v);
const text = (v: unknown, lo: number, hi: number): v is string => typeof v === 'string' && v.trim().length >= lo && v.length <= hi && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
const src = (v: unknown): v is string => typeof v === 'string' && /^[\w:.@\- ]{2,120}$/.test(v);

export function checkTurnLanes(v: string): string | null {
  if (v.length > 300) return 'is too long';
  for (const lane of v.split('|')) for (const t of lane.split(';')) if (t && !(TURNS as readonly string[]).includes(t)) return `has an unknown arrow "${t.slice(0, 20)}"`;
  return null;
}

/** Returns the problems found. An empty list means the correction is valid. */
export function checkCorrection(c: unknown): string[] {
  if (!isObj(c)) return ['The correction must be an object.'];
  const err: string[] = [], op = c.op as Correction['op'];
  if (!OPS.includes(op)) return [`op must be one of ${OPS.join(', ')}.`];
  const allowed: Record<Correction['op'], string[]> = {
    'edge.set': ['src', 'near', 'all', 'road', 'set'], 'edge.close': ['src', 'near', 'all'], 'ban.add': ['src', 'near', 'to_src', 'to_near'], landmark: ['near', 'landmark'], sign: ['near', 'sign', 'src', 'to_src'],
  };
  const unknown = (o: Obj, keys: string[], where: string) => { for (const k of Object.keys(o)) if (!keys.includes(k)) err.push(`${where}${k.slice(0, 40)} is not a known field here.`); };
  unknown(c, ['op', 'reason', 'evidence', ...allowed[op]], '');
  const point = (k: 'near' | 'to_near') => {
    const p = c[k];
    if (!Array.isArray(p) || p.length !== 2 || !num(p[0], 51, 56.6) || !num(p[1], 22.4, 26.5)) err.push(`${k} must be [lon, lat] inside the UAE.`);
  };
  if (!text(c.reason, 5, 1000)) err.push('reason is required, 5 to 1000 characters.');
  if (!text(c.evidence, 5, 1000)) err.push('evidence is required, 5 to 1000 characters.');
  else if (BLOCKED.test(c.evidence)) err.push('The evidence names a map provider that we may not copy from. See docs/MAP_LICENSING.md.');
  if (c.all !== undefined && typeof c.all !== 'boolean') err.push('all must be true or false.');
  const road = op === 'edge.set' && c.road !== undefined;
  if (op === 'landmark' || op === 'sign') point('near');
  else if (road) {
    const r = c.road;
    if (c.src !== undefined || c.near !== undefined || c.all !== undefined) err.push('A correction names a road or a way, not both.');
    if (!isObj(r)) err.push('road must be an object.');
    else {
      unknown(r, ['name', 'ref', 'box', 'before', 'was'], 'road.');
      if (!text(r.name, 2, 80)) err.push('road.name is required, 2 to 80 characters.');
      if (r.ref !== undefined && !text(r.ref, 1, 20)) err.push('road.ref must be 1 to 20 characters.');
      const b = r.box;
      if (!(Array.isArray(b) && b.length === 4 && num(b[0], 51, 56.6) && num(b[1], 22.4, 26.5) && num(b[2], b[0], 56.6) && num(b[3], b[1], 26.5))) err.push('road.box must be [west, south, east, north] inside the UAE.');
      if (r.before !== undefined && !(typeof r.before === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.before) && !Number.isNaN(Date.parse(r.before)))) err.push('road.before must be a date like 2026-11-01.');
      if (r.was !== undefined && !int(r.was, 5, 160)) err.push('road.was must be a whole number from 5 to 160.');
      if (r.was !== undefined && r.before === undefined) err.push('road.was needs road.before.');
    }
    if (isObj(c.set) && Object.keys(c.set).some(k => k !== 'speed')) err.push('A rule for a road can only set speed.');
  } else {
    if (!src(c.src)) err.push('src must be a source way id, for example w123456@7.');
    if (c.near !== undefined || c.all !== true) point('near');
  }
  if (op === 'sign') for (const k of ['src', 'to_src'] as const) if (c[k] !== undefined && !src(c[k])) err.push(`${k} must be a source way id.`);
  if (op === 'ban.add') { if (!src(c.to_src)) err.push('to_src must be a source way id.'); if (c.to_near !== undefined) point('to_near'); }
  if (op === 'edge.set') {
    const s = c.set;
    if (!isObj(s) || !Object.keys(s).length) err.push('set must change at least one field.');
    else {
      unknown(s, ['lanes', 'speed', 'lane_width', 'turn_lanes', 'turn_lanes_back'], 'set.');
      const l = s.lanes;
      if (l !== undefined && !(Array.isArray(l) && l.length === 2 && int(l[0], 1, 8) && int(l[1], 0, 8))) err.push('set.lanes must be [forward 1 to 8, back 0 to 8].');
      if (s.speed !== undefined && !int(s.speed, 5, 160)) err.push('set.speed must be a whole number from 5 to 160.');
      if (s.lane_width !== undefined && !num(s.lane_width, 2, 6)) err.push('set.lane_width must be 2 to 6 metres.');
      (['turn_lanes', 'turn_lanes_back'] as const).forEach((k, i) => {
        const v = s[k]; if (v === undefined) return;
        const e = typeof v === 'string' ? checkTurnLanes(v) : 'must be text';
        if (e) err.push(`set.${k} ${e}.`);
        else if (v !== '' && Array.isArray(l) && (v as string).split('|').length !== l[i]) err.push(`set.${k} must list ${l[i]} lanes.`);
      });
    }
  }
  if (op === 'landmark') {
    const s = c.landmark;
    if (!isObj(s)) err.push('landmark is required.');
    else {
      unknown(s, ['action', 'name', 'name_ar', 'rot', 'size', 'height'], 'landmark.');
      if (s.action !== 'place' && s.action !== 'remove') err.push('landmark.action must be place or remove.');
      if (!text(s.name, 2, 80)) err.push('landmark.name is required, 2 to 80 characters.');
      if (s.name_ar !== undefined && !text(s.name_ar, 1, 80)) err.push('landmark.name_ar must be 1 to 80 characters.');
      if (s.rot !== undefined && !num(s.rot, -360, 360)) err.push('landmark.rot must be degrees from -360 to 360.');
      if (s.size !== undefined && !(Array.isArray(s.size) && s.size.length === 2 && s.size.every(v => num(v, 1, 2000)))) err.push('landmark.size must be [length, width] in metres.');
      if (s.height !== undefined && !num(s.height, 1, 1000)) err.push('landmark.height must be 1 to 1000 metres.');
    }
  }
  if (op === 'sign') {
    const s = c.sign;
    if (!isObj(s)) err.push('sign is required.');
    else {
      unknown(s, ['action', 'kind', 'heading', 'value'], 'sign.');
      if (s.action !== 'place' && s.action !== 'remove') err.push('sign.action must be place or remove.');
      if (!(SIGN_KINDS as readonly unknown[]).includes(s.kind)) err.push(`sign.kind must be one of ${SIGN_KINDS.join(', ')}.`);
      if (s.heading !== undefined && !num(s.heading, 0, 360)) err.push('sign.heading must be a compass bearing, 0 to 360.');
      if (s.value !== undefined && !text(s.value, 1, 120)) err.push('sign.value must be 1 to 120 characters.');
      if (s.kind === 'direction' && s.action === 'place' && (!src(c.to_src) || !text(s.value, 1, 120))) err.push('A direction sign needs its places in sign.value, separated by semicolons, and in to_src the way id of the road it points to.');
      if (s.kind !== 'direction' && c.to_src !== undefined) err.push('Only a direction sign can have to_src.');
      if (s.kind === 'speed_limit' && s.action === 'place' && !/^\d{2,3}$/.test(String(s.value ?? ''))) err.push('A speed limit sign needs a number in sign.value.');
    }
  }
  return err;
}
