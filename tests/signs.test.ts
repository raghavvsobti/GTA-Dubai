import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decodeTile } from '../src/core/tile';

const raw = JSON.parse(gunzipSync(readFileSync('public/world/t/0_0.json.gz')).toString());
describe('signs from reviewed corrections', () => {
  it('reads sign posts in world metres', () => {
    const t = decodeTile({ ...raw, sx: [[1234, 567, -157, 'speed_limit', '80', raw.e[0][0]]] });
    expect(t.posts).toEqual([{ x: t.ox + 123.4, y: t.oy + 56.7, heading: -1.57, kind: 'speed_limit', text: '80', edge: raw.e[0][0] }]);
  });
  it('accepts tiles without any', () => expect(decodeTile(raw).posts).toEqual([]));
});
