import { xpFor } from '../game/content';
import { hourAt, START } from '../game/sky/clock';
import type { Profile, Settings } from '../game/api';
import { useStore, useUi } from './ctx';
import { Bar } from './parts';

/** The hour of the city: the world clock of the profile, or the hour the player has fixed. */
export const cityHour = (p: Profile, s: Pick<Settings, 'time' | 'timeFlow'>) => s.timeFlow ? hourAt(p.sky?.t ?? START) : s.time;

/** Hour, level and money. They stand in the same corner of every screen, in this order. */
export function Status({ children }: { children?: preact.ComponentChildren }) {
  const { api, tr, fmt, settings } = useUi(), p = useStore(api.profile), low = xpFor(p.level), pct = Math.max(0, Math.min(100, (p.xp - low) / (xpFor(p.level + 1) - low) * 100));
  return <div class="status"><span class="status-hour" dir="ltr">{fmt.clock(Math.round(cityHour(p, settings) * 12) * 300)}</span><span class="status-level"><b>{tr('level', { n: fmt.num(p.level) })}</b><Bar value={pct} /></span><b class="status-money">{fmt.money(p.money)}</b>{children}</div>;
}
