import { useEffect, useMemo, useState } from 'preact/hooks';
import type { MissionPreview } from '../../game/api';
import { dailyId, dailyMission, dailyStreak, dubaiDay, isDaily, newPlay, SHARE, untilNext, windowFor, limitTime } from '../../game/play/daily';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { MapView } from '../map/MapView';
import type { Pin } from '../map/view';
import { Bar, Btn, Credit } from '../parts';
import { Hints } from '../play/Hints';
import { useGo, usePlay } from '../play/use';
import { usePlaceName } from './MapScreen';

/** One route a day. The map shows the way, the panel says what counts. */
export function Daily() {
  const { api, tr, tx, back, fmt, toast } = useUi(), { w } = usePlay(), name = usePlaceName(), p = useStore(api.profile), play = p.play ?? newPlay(), [n, setDay] = useState(dubaiDay), [left, setLeft] = useState(untilNext), [pre, setPre] = useState<MissionPreview | null>(null), m = useMemo(() => dailyMission(n), [n]), ago = useMemo(() => dailyMission(n - 1), [n]), top = useMemo(() => Object.keys(play.best).filter(isDaily).sort((a, b) => play.best[b] - play.best[a] || +b.slice(2) - +a.slice(2))[0], [play]), topM = useMemo(() => top ? dailyMission(+top.slice(2)) : null, [top]), shut = !api.licensed();
  useEffect(() => { const id = setInterval(() => { setLeft(untilNext()); setDay(dubaiDay()); }, 10000); return () => clearInterval(id); }, []);
  useEffect(() => { let on = true; setPre(null); api.previewMission(m.id).then(q => { if (!on) return; setPre(q); if (!q) toast(tr('b_failed')); }, () => on && toast(tr('b_failed'))); return () => { on = false; }; }, [m]);
  const routes = useMemo(() => pre ? [{ line: pre.route.line, main: true }] : [], [pre]), pins = useMemo<Pin[]>(() => [{ x: m.from.x, y: m.from.y, kind: 'from' }, { x: m.to.x, y: m.to.y, kind: 'to' }], [m]), win = pre && api.graph ? windowFor(pre.route.length, limitTime(api.graph, pre.route)) : null, best = play.best[m.id], days = dailyStreak(play, n);
  useGo(!!pre && !shut); const hours = Math.floor(left / 3600), mins = Math.floor(left % 3600 / 60);
  return <main class="briefing daily">
    <MapView still label={tr('preview')} routes={routes} pins={pins} focus={pre?.route.line ?? new Float32Array([m.from.x, m.from.y, m.to.x, m.to.y])} focusKey={m.id + (pre ? 1 : 0)} inset={{ l: 40, r: 40, t: 60, b: 40 }} />
    <section class="brief">
      <header class="sheet-sign sign"><button class="sign-back" aria-label={tr('back')} data-back onClick={back}><Icon n="back" flip /></button><div class="brief-title"><h1>{w('daily')}</h1><p>{name(m.from)} <Icon n="chevron" size={16} flip /> {name(m.to)}</p></div></header>
      <div class="sheet-body">
        <p>{w('d_same')} {w('d_left', { t: `${fmt.num(hours)}:${String(mins).padStart(2, '0')}` })}</p>
        <dl class="facts"><div><dt>{pre ? fmt.dist(pre.route.length) : '…'}</dt><dd>{w('d_length')}</dd></div><div><dt>{best === undefined ? '–' : fmt.num(best)}</dt><dd>{w(best === undefined ? 'd_none' : 'd_best')}</dd></div><div><dt>{fmt.num(days)}</dt><dd>{w('d_streak')}</dd></div></dl>
        <Week n={n} best={play.best} />
        <h2>{w('d_count')}</h2>
        <ul class="ranked daily-count">{(['rules', 'smooth', 'lane', 'time'] as const).map(k => <li key={k}><span>{w(`d_${k}`)}</span><Bar value={SHARE[k] * 200} /><b>{fmt.num(SHARE[k] * 100)}%</b></li>)}</ul>
        <p><Icon n="shield" size={18} /> {w('d_over_d')}</p>
        {win && <p><Icon n="clock" size={18} /> <b>{w('d_window', { a: fmt.timer(win.early), b: fmt.timer(win.late) })}</b> {w('d_window_d')}</p>}
        <dl class="daily-past"><div><dt>{w('d_yesterday')}</dt><dd>{name(ago.from)} <Icon n="chevron" size={16} flip /> {name(ago.to)}</dd><dd class="daily-n">{ago.id in play.best ? fmt.num(play.best[ago.id]) : <small>{w('d_missed')}</small>}</dd></div>
          {topM && <div><dt>{w('d_top')}</dt><dd>{name(topM.from)} <Icon n="chevron" size={16} flip /> {name(topM.to)}</dd><dd class="daily-n">{fmt.num(play.best[topM.id])}</dd></div>}</dl>
        {pre && pre.route.tolls.length > 0 && <p>{tr('tolls', { names: fmt.list(pre.route.tolls.map(tx)) })}</p>}
      </div>
      <footer class="sheet-foot"><Btn look="go" ic={shut ? 'lock' : 'play'} disabled={!pre || shut} onClick={() => void api.start({ mode: 'mission', mission: m.id, from: m.from, to: m.to, route: pre!.route })}>{shut ? w('d_locked') : w(best === undefined ? 'd_go' : 'd_again')}</Btn></footer>
      <Hints items={['ok', 'back']} /><Credit />
    </section>
  </main>;
}

/** The last seven days, today at the end. */
function Week({ n, best }: { n: number; best: Record<string, number> }) {
  const { fmt, lang } = useUi(), { w } = usePlay(), day = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-AE' : lang === 'hi' ? 'hi-IN' : 'en-GB', { weekday: 'short', timeZone: 'UTC' });
  return <ol class="week" aria-label={w('d_week')}>{Array.from({ length: 7 }, (_, i) => n - 6 + i).map(d => { const s = best[dailyId(d)]; return <li key={d} class={`${s === undefined ? '' : 'week-on'} ${d === n ? 'week-now' : ''}`}><small>{day.format(d * 864e5)}</small><b>{s === undefined ? <span class="sr">{w('d_none')}</span> : fmt.num(s)}</b></li>; })}</ol>;
}
