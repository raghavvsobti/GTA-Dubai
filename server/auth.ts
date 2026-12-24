import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export interface Cost { N: number; r: number; p: number }
export const COST: Cost = { N: 32768, r: 8, p: 3 };
const derive = (password: string, salt: Buffer, c: Cost) => new Promise<Buffer>((done, fail) =>
  scrypt(password.normalize('NFKC'), salt, 32, { ...c, maxmem: 256 * c.N * c.r }, (e, k) => e ? fail(e) : done(k)));

export async function hashPassword(password: string, c: Cost = COST): Promise<string> {
  const salt = randomBytes(16);
  return ['scrypt', c.N, c.r, c.p, salt.toString('base64url'), (await derive(password, salt, c)).toString('base64url')].join('$');
}
export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [, N, r, p, salt, key] = stored.split('$'), want = Buffer.from(key, 'base64url');
  const got = await derive(password, Buffer.from(salt, 'base64url'), { N: +N, r: +r, p: +p });
  return got.length === want.length && timingSafeEqual(got, want);
}
export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

export const cleanName = (v: unknown): string | null => typeof v === 'string' && /^[a-z0-9][a-z0-9_-]{2,23}$/.test(v.trim().toLowerCase()) ? v.trim().toLowerCase() : null;
export function passwordProblem(v: unknown, name: string): string | null {
  if (typeof v !== 'string' || [...v].length < 10) return 'Use a password of at least 10 characters.';
  if (v.length > 200) return 'Use a password of at most 200 characters.';
  if (v.toLowerCase().includes(name)) return 'The password must not contain the username.';
  if (new Set(v).size < 4) return 'The password repeats too few characters.';
  return null;
}
