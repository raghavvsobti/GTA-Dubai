import type { Word } from './accountText';

/** The same rules as on the server, so the answer comes at once and in the player's language. */
export function check(user: string, pass: string): Word | null {
  const u = user.trim().toLowerCase(); if (!/^[a-z0-9][a-z0-9_-]{2,23}$/.test(u)) return 'bad_name';
  return [...pass].length < 10 ? 'bad_short' : pass.toLowerCase().includes(u) ? 'bad_has' : new Set(pass).size < 4 ? 'bad_same' : null;
}
