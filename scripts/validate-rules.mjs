#!/usr/bin/env node
// Validates the shape of the driving rules file. Node 22, no dependencies.
// Usage: node scripts/validate-rules.mjs [path/to/rules.json]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = process.argv[2] ?? fileURLToPath(new URL('../data/rules/uae-dubai.v1.json', import.meta.url));

const CATEGORIES = 'speed lane signal stop giveway roundabout indicator following pedestrian overtaking shoulder phone seatbelt parking school emergency bus_lane yellow_box u_turn solid_line reckless wrong_way salik'.split(' ');
const DETECTORS = 'speeding minimum_speed red_light stop_sign wrong_way solid_line_cross no_indicator tailgating shoulder_driving off_road pedestrian_failure yellow_box illegal_u_turn bus_lane wrong_turn_lane collision harsh_braking roundabout_lane emergency_yield seatbelt phone hard_shoulder school_zone parking live_lane_stop salik_gate sudden_swerve lights_at_night'.split(' ');
const JURISDICTIONS = ['AE', 'AE-DU'];
const SEVERITIES = ['critical', 'major', 'minor'];
const VERIFICATIONS = ['verified_primary', 'verified_secondary', 'unverified'];
const PENALTY_VERIFICATIONS = ['verified_primary', 'verified_secondary'];

const errors = [];
const warnings = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isAmount = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isHttps = (v) => {
  try {
    return typeof v === 'string' && new URL(v).protocol === 'https:';
  } catch {
    return false;
  }
};
const isDate = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
};
const oneOf = (where, name, value, list) => {
  if (!list.includes(value)) fail(where, `${name} is not an allowed value: ${JSON.stringify(value)}`);
};

function checkPenalty(where, p, amounts = ['fine_aed', 'black_points', 'impound_days']) {
  if (!isObject(p)) return fail(where, 'penalty must be null or an object');
  for (const key of amounts) {
    if (!(key in p)) fail(where, `${key} is missing (use null when not known)`);
    else if (p[key] !== null && !isAmount(p[key])) fail(where, `${key} must be null or a number of 0 or more`);
  }
  if (amounts.every((key) => p[key] == null) && !isText(p.note)) fail(where, 'penalty has no amount and no note');
  if (typeof p.note !== 'string') fail(where, 'note must be a string');
  if (!isHttps(p.source_url)) fail(where, 'penalty needs an https source_url');
  oneOf(where, 'penalty verification', p.verification, PENALTY_VERIFICATIONS);
}

function checkNumbers(where, value) {
  if (!isObject(value)) return fail(where, 'must be an object');
  for (const [key, v] of Object.entries(value)) {
    if (typeof v !== 'number' || !Number.isFinite(v)) fail(where, `${key} must be a number`);
  }
}

function checkRule(rule, index, ids) {
  if (!isObject(rule)) return fail(`rules[${index}]`, 'must be an object');
  const where = isText(rule.id) ? rule.id : `rules[${index}]`;
  if (!/^[A-Z]{3}-\d{3}$/.test(rule.id ?? '')) fail(where, 'id must look like SPD-001');
  if (ids.has(rule.id)) fail(where, 'duplicate id');
  ids.add(rule.id);

  for (const key of ['title', 'description', 'explanation']) {
    if (!isText(rule[key])) fail(where, `${key} is required`);
  }
  oneOf(where, 'category', rule.category, CATEGORIES);
  oneOf(where, 'jurisdiction', rule.jurisdiction, JURISDICTIONS);
  oneOf(where, 'verification', rule.verification, VERIFICATIONS);
  oneOf(where, 'severity', rule.severity, SEVERITIES);
  if (rule.detector !== null) oneOf(where, 'detector', rule.detector, DETECTORS);

  if (!isObject(rule.source)) fail(where, 'source is required');
  else {
    if (!isText(rule.source.title)) fail(where, 'source.title is required');
    if (!isText(rule.source.publisher)) fail(where, 'source.publisher is required');
    if (!isHttps(rule.source.url)) fail(where, 'source.url must be an https url');
    if (typeof rule.source.primary !== 'boolean') fail(where, 'source.primary must be true or false');
    if (rule.verification === 'verified_primary' && rule.source.primary !== true) {
      fail(where, 'verified_primary needs a primary source');
    }
  }

  if (!('effective_date' in rule)) fail(where, 'effective_date is required (use null when not known)');
  else if (rule.effective_date !== null && !isDate(rule.effective_date)) fail(where, 'effective_date must be null or YYYY-MM-DD');
  if (!isDate(rule.last_verified)) fail(where, 'last_verified must be YYYY-MM-DD');

  checkNumbers(`${where}.params`, rule.params);
  checkNumbers(`${where}.simulator_params`, rule.simulator_params);

  if (!('penalty' in rule)) fail(where, 'penalty is required (use null when none is confirmed)');
  else if (rule.penalty !== null) checkPenalty(`${where}.penalty`, rule.penalty);

  if (rule.penalty_tiers !== undefined) {
    if (!Array.isArray(rule.penalty_tiers) || rule.penalty_tiers.length === 0) {
      return fail(where, 'penalty_tiers must be a non-empty array');
    }
    let previousMax = 0;
    rule.penalty_tiers.forEach((tier, i) => {
      const at = `${where}.penalty_tiers[${i}]`;
      checkPenalty(at, tier);
      if (!isObject(tier)) return;
      if (tier.over_min_kmh !== previousMax) fail(at, 'over_min_kmh must equal the previous over_max_kmh');
      const last = i === rule.penalty_tiers.length - 1;
      if (last ? tier.over_max_kmh !== null : !(tier.over_max_kmh > tier.over_min_kmh)) {
        fail(at, 'over_max_kmh must rise, and must be null only in the last tier');
      }
      previousMax = tier.over_max_kmh;
    });
  }
}

function checkSalik(salik) {
  if (!isObject(salik)) return fail('salik', 'is required');
  if (!Array.isArray(salik.gates) || salik.gates.length === 0) fail('salik.gates', 'must be a non-empty array');
  else {
    const names = new Set();
    salik.gates.forEach((gate, i) => {
      const where = `salik.gates[${i}]`;
      if (!isText(gate?.name) || !isText(gate?.road)) fail(where, 'name and road are required');
      if (!isHttps(gate?.source_url)) fail(where, 'source_url must be an https url');
      if (names.has(gate?.name)) fail(where, 'duplicate gate name');
      names.add(gate?.name);
    });
  }
  oneOf('salik', 'verification', salik.verification, VERIFICATIONS);
  if (!isObject(salik.tariff)) return fail('salik.tariff', 'is required');
  for (const key of ['peak', 'off_peak', 'sunday']) {
    if (!isAmount(salik.tariff[key]?.price)) fail(`salik.tariff.${key}`, 'price must be a number');
  }
  const urls = salik.tariff.source_urls;
  if (!Array.isArray(urls) || urls.length === 0 || !urls.every(isHttps)) fail('salik.tariff', 'source_urls must list https urls');
}

let data;
try {
  data = JSON.parse(readFileSync(file, 'utf8'));
} catch (error) {
  console.error(`Cannot read ${file}: ${error.message}`);
  process.exit(1);
}

if (!isObject(data)) fail('file', 'must contain an object');
else {
  if (!/^\d+\.\d+\.\d+$/.test(data.version ?? '')) fail('version', 'must be semver');
  oneOf('file', 'jurisdiction_default', data.jurisdiction_default, JURISDICTIONS);
  if (!isDate(data.compiled)) fail('compiled', 'must be YYYY-MM-DD');
  if (!Array.isArray(data.rules) || data.rules.length === 0) fail('rules', 'must be a non-empty array');
  else {
    const ids = new Set();
    data.rules.forEach((rule, i) => checkRule(rule, i, ids));
    const usedCategories = new Set(data.rules.map((r) => r?.category));
    for (const c of CATEGORIES) if (!usedCategories.has(c)) fail('rules', `no rule covers category ${c}`);
    const usedDetectors = new Set(data.rules.map((r) => r?.detector));
    for (const d of DETECTORS) if (!usedDetectors.has(d)) warnings.push(`no rule uses detector ${d}`);
  }
  checkSalik(data.salik);
}

for (const w of warnings) console.warn(`warning: ${w}`);
if (errors.length > 0) {
  for (const e of errors) console.error(`error: ${e}`);
  console.error(`${errors.length} error(s) in ${file}`);
  process.exit(1);
}
const tally = Object.fromEntries(VERIFICATIONS.map((v) => [v, data.rules.filter((r) => r.verification === v).length]));
console.log(`OK: ${data.rules.length} rules, ${data.salik.gates.length} Salik gates, ${JSON.stringify(tally)}`);
