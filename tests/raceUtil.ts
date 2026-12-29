import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readCourse, type RaceFile } from '../src/core/raceLine';
import { course } from '../src/game/race/courses';

/** The baked courses: the file of the game, or RACE_FILE while a new one is made. */
export function raceFile(): RaceFile { const own = new URL('../public/world/race.json.gz', import.meta.url), f = process.env.RACE_FILE ?? own; if (!existsSync(f)) throw new Error('public/world/race.json.gz is missing: node tools/race.mjs public/world/race.json.gz'); return JSON.parse(gunzipSync(readFileSync(f)).toString()); }
const file = raceFile(); export const FILE = file; export const load = (id: string) => readCourse(id, file.courses[id], course(id)!.kind === 'sand');
