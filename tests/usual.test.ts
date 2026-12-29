import { expect, it } from 'vitest';
import { passed, usual } from '../src/render/usual';

it('one late picture gives no more time to the work of the next ones, a slow device and a cover do', () => {
  usual.ms = 16; for (let i = 0; i < 20; i++) passed(16); passed(900); expect(usual.ms).toBeLessThan(20); passed(16); expect(usual.ms).toBe(16);
  for (let i = 0; i < 60; i++) passed(200); expect(usual.ms).toBe(200); passed(16); passed(900, true); expect(usual.ms).toBe(900); passed(16); expect(usual.ms).toBe(16);
});
