import type { Lang } from '../game/api';
import { dict, t } from './i18n';

export interface Formatter {
  num(n: number, digits?: number): string; dist(m: number): string; time(s: number): string; money(n: number): string; clock(seconds: number): string; timer(seconds: number): string; date(iso: string): string; list(items: string[]): string;
}

/** A distance as a guide says it: 10 m steps near by, then 50 m, then 100 m. */
export const nearly = (d: number) => d > 950 ? Math.round(d / 100) * 100 : d > 200 ? Math.round(d / 50) * 50 : Math.max(0, Math.round(d / 10) * 10);
/** Numbers, distances and times in the player's language. */
export function formatter(lang: Lang): Formatter {
  const locale = dict(lang).locale, num = (n: number, digits = 0) => n.toLocaleString(locale, { maximumFractionDigits: digits });
  return {
    num,
    dist: m => m >= 1000 ? t('u_km', lang, { n: num(m / 1000, m < 20000 ? 1 : 0) }) : t('u_m', lang, { n: num(m) }),
    time: s => { const min = Math.max(1, Math.round(s / 60)); return min < 60 ? t('u_min', lang, { n: num(min) }) : t('u_h', lang, { h: num(Math.floor(min / 60)), m: num(min % 60) }); },
    money: n => t('u_aed', lang, { n: num(n) }),
    clock: s => { const m = Math.floor(((s % 86400) + 86400) % 86400 / 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; },
    timer: s => { const n = Math.max(0, Math.floor(s)), h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, p = (v: number) => String(v).padStart(2, '0'); return `${h ? `${h}:${p(m)}` : m}:${p(n % 60)}`; },
    date: iso => { const d = new Date(iso); return isNaN(+d) ? iso : d.toLocaleDateString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); },
    list: items => items.join(lang === 'ar' ? '، ' : ', '),
  };
}
