/** Medals, money and things of the capers in the profile. Everything is a key in `discovered`, which is merged as a union: nothing is lost and nothing is paid twice. */
import type { Profile } from '../api';
import { levelFor } from '../content';
import type { Def, Over } from './types';

const SHARE = [0, .35, .6, 1], EXTRA = .2;
export const best = (seen: readonly string[], id: string) => [3, 2, 1].find(s => seen.includes(`caper:${id}:${s}`)) ?? 0;
export const hasBonus = (seen: readonly string[], id: string) => seen.includes(`caper:${id}:b`);
export const hasItem = (seen: readonly string[], item: string) => seen.includes(`item:${item}`);
const tens = (v: number) => Math.round(v / 10) * 10;
/** What this ending gives: a better medal pays the difference, the same again pays a tenth. */
export function worth(p: Profile, d: Def, o: Over): { pay: number; xp: number; keys: string[]; item: boolean; better: boolean } {
  if (!o.won || !o.stars) return { pay: 0, xp: 0, keys: [], item: false, better: false }; const was = best(p.discovered, d.id), better = o.stars > was, keys: string[] = [];
  let pay = better ? tens(d.pay * SHARE[o.stars]) - tens(d.pay * SHARE[was]) : tens(d.pay * .1); for (let s = was + 1; s <= o.stars; s++) keys.push(`caper:${d.id}:${s}`);
  if (o.bonus && !hasBonus(p.discovered, d.id)) { keys.push(`caper:${d.id}:b`); pay += tens(d.pay * EXTRA); } const item = !hasItem(p.discovered, d.item.id); if (item) keys.push(`item:${d.item.id}`); return { pay, xp: better ? 60 : 15, keys, item, better };
}
export function paidFor(p: Profile, d: Def, o: Over): Profile { const w = worth(p, d, o), xp = p.xp + w.xp; return { ...p, money: p.money + w.pay, xp, level: Math.max(p.level, levelFor(xp)), discovered: [...p.discovered, ...w.keys], ...(w.item ? { roof: d.item.id } : {}), updated: new Date().toISOString() }; }
