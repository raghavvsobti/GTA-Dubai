import { closeSync, fsyncSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import type { Correction } from '#corrections';
import type { CorrectionsFile } from '#storage';

export class CorrectionsFileError extends Error {}

/** data/overrides/corrections.json. The build reads every *.json file in that folder, so the temporary file must not end in .json. */
export const correctionsFile = (path: string): CorrectionsFile => ({
  read() {
    let v: unknown;
    try { v = JSON.parse(readFileSync(path, 'utf8')); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []; throw new CorrectionsFileError('corrections.json cannot be read.'); }
    if (!Array.isArray(v) || !v.every(c => c && typeof c === 'object' && typeof c.id === 'string' && typeof c.op === 'string') || new Set(v.map(c => c.id)).size !== v.length) throw new CorrectionsFileError('corrections.json must be a list of corrections with unique ids.');
    return v as Correction[];
  },
  write(list) {
    const tmp = `${path}.${process.pid}.tmp`;
    try {
      const fd = openSync(tmp, 'w', 0o644);
      try { writeFileSync(fd, `${JSON.stringify(list, null, 2)}\n`); fsyncSync(fd); } finally { closeSync(fd); }
      renameSync(tmp, path);
    } catch (e) { rmSync(tmp, { force: true }); throw e; }
  },
});
