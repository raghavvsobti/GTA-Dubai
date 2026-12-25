import { describe, expect, it } from 'vitest';
import { passwordProblem, cleanName } from '../server/auth';
import { check } from '../src/ui/screens/accountRules';
import { TEXT, word, type Word } from '../src/ui/screens/accountText';

const keys = Object.keys(TEXT.en) as Word[], holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();
describe('account words', () => {
  it('exist in three languages with the same blanks', () => { for (const l of ['ar', 'hi'] as const) for (const k of keys) { expect(TEXT[l][k].trim(), `${l} ${k}`).toBeTruthy(); expect(holes(TEXT[l][k]), `${l} ${k}`).toBe(holes(TEXT.en[k])); expect(TEXT[l][k], `${l} ${k}`).toMatch(l === 'ar' ? /[\u0600-\u06ff]/ : /[\u0900-\u097f]/); } });
  it('stay plain', () => { for (const k of keys) { expect(TEXT.en[k], k).not.toMatch(/\b(can|may|just|that|very|really|actually|certainly|probably|basically|could|maybe|imagine|unlock|discover|embark)\b/i); for (const l of ['en', 'ar', 'hi'] as const) expect(TEXT[l][k], `${l} ${k}`).not.toContain('\u2014'); } });
  it('have a line for every error the client knows', () => { for (const e of ['no_server', 'signed_out', 'unsaved', 'failed', 'login_failed', 'recover_failed', 'name_unavailable', 'invalid', 'rate_limited', 'too_large', 'setup', 'database']) expect(keys).toContain(`e_${e}`); expect(word('en', 'e_rate_limited', { n: 5 })).toBe('Too many tries. Wait 5 minutes.'); });
});
it('the form has the same rules as the server', () => {
  for (const [u, p] of [['asha', 'correct horse'], ['as', 'correct horse'], ['Asha_1', 'correct horse'], ['asha', 'short'], ['asha', 'xxASHAxx 12'], ['asha', 'aaaaaaaaaaaa'], ['आशा', 'correct horse'], ['-asha', 'correct horse'], ['a b c', 'correct horse']]) { const n = cleanName(u); expect(check(u, p) === null, `${u} ${p}`).toBe(!!n && !passwordProblem(p, n)); }
});
