import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Incident, JourneyResult } from '../../game/api';
import { lapText } from '../../game/play/track';
import { SHARE } from '../../game/play/daily';
import { usePlay } from '../play/use';
import { whyText } from '../play/words';
import { useRoadNames, useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { MapView } from '../map/MapView';
import type { Pin } from '../map/view';
import { useCount } from '../count';
import { Bar, Btn, Credit, Points, Stars } from '../parts';
import { xpFor } from '../../game/content';
import { ShareCard } from '../play/ShareCard';
import { useWon, WonIcon } from '../story';
import { say } from '../story/words';
import { SKILLS } from './Progress';

/** The drive whose details are open. The replay comes back to them. */
let opened = '';

export function Results() {
  const { api } = useUi(), r = useStore(api.result), [more, setMore] = useState(!!r && opened === r.id); if (!r) return null; if (r.track) return <TrackResult r={r} t={r.track} />;
  const show = (on: boolean) => { opened = on ? r.id : ''; setMore(on); }; return more ? <Details r={r} onBack={() => show(false)} /> : <Win r={r} onMore={() => show(true)} />;
}

/** Goes on after a drive: a story drive leads straight into the next part. */
const useOn = () => { const { api } = useUi(); return (r: JourneyResult) => { if (r.story) void api.story.play(); else api.go('menu'); }; };

interface News { key: string; ic: ComponentChildren; small?: string; text: string; tip?: boolean }
/** What a drive brought, the most important first. */
function useNews(r: JourneyResult): News[] {
  const { api, tr, tx, mission, fmt, lang } = useUi(), { w } = usePlay(), p = useStore(api.profile), view = useStore(api.story.view), lines = useWon(), won = r.story?.passed && view.won?.beat === r.story.beat ? view.won : null, goal = r.story?.passed && view.beat ? say(view.beat.goal, lang, p.name) : '', tip = r.incidents[0] ? tx(r.incidents[0].fix) : r.practice[0] ? tx(r.practice[0]) : '';
  const opens = r.levelUp ? api.missions.filter(m => m.level === p.level && m.id !== r.mission?.id).slice(0, 2) : [], d = r.daily;
  return [...(won ? lines(won).map(l => ({ key: l.text, ic: <WonIcon ic={l.ic} />, text: l.text })) : []), ...(goal ? [{ key: 'goal', ic: <Icon n="flag" />, small: w('next'), text: goal }] : []), ...(r.levelUp ? [{ key: 'level', ic: <Icon n="star" />, text: tr('r_level_up', { n: fmt.num(p.level) }) }] : []),
    ...(d ? [{ key: 'daily', ic: <Icon n="star" />, small: w('d_result'), text: fmt.num(d.score) + (d.was === null || d.score > d.was ? `, ${w('d_new')}` : '') }] : []), ...opens.map(m => ({ key: m.id, ic: <Icon n="road" />, small: w('r_new'), text: mission(m).title })), ...r.achievements.map(a => ({ key: a, ic: <Icon n="shield" />, small: tr('r_award'), text: tx(a) })),
    ...(r.best?.saved ? [{ key: 'best', ic: <Icon n="check" />, text: w('best_saved') }] : []), ...(tip ? [{ key: 'tip', ic: <Icon n="info" />, small: w('r_tip2'), text: tip, tip: true }] : [])];
}
const Piece = ({ n }: { n: News }) => <>{n.ic}<span>{n.small && <small>{n.small}</small>}{n.tip ? n.text : <b dir="auto">{n.text}</b>}</span></>;
/** The news of a drive in two rows, on a phone held sideways in one. The rest waits in the details. */
function Chips({ news, onMore }: { news: News[]; onMore: () => void }) {
  const { fmt } = useUi(), { w } = usePlay(), box = useRef<HTMLUListElement>(null), [fit, setFit] = useState(news.length), [size, setSize] = useState('');
  useEffect(() => { const f = () => setSize(`${innerWidth} ${innerHeight}`); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  useLayoutEffect(() => { setFit(news.length); }, [size, news.length]);
  const trim = () => { const e = box.current; if (!e?.children) return; const rows = new Set([...e.children].map(c => (c as HTMLElement).offsetTop + (c as HTMLElement).offsetHeight)).size; if (rows > (innerHeight <= 480 ? 1 : 2)) setFit(n => n < 2 ? n : n - 1); };
  useLayoutEffect(trim); /* a font that comes late, or larger text, makes the list higher without a new drawing */
  useEffect(() => { if (!box.current || typeof ResizeObserver === 'undefined') return; const o = new ResizeObserver(trim); o.observe(box.current); return () => o.disconnect(); }, []);
  const rest = news.length - fit; return <ul class="win-new" ref={box}>{news.slice(0, fit).map(n => <li key={n.key} class={n.tip ? 'win-tip' : ''}><Piece n={n} /></li>)}{rest > 0 && <li class="win-rest"><Btn onClick={onMore}>{w('r_also', { n: fmt.num(rest) })}</Btn></li>}</ul>;
}

/** First the reward: the grade, the points on their way to the account, what is open now, one thing for next time. */
function Win({ r, onMore }: { r: JourneyResult; onMore: () => void }) {
  const { api, tr, tx, mission, fmt } = useUi(), { w } = usePlay(), p = useStore(api.profile), on = useOn(), bad = r.grade === 'Fail' || !r.completed || r.story?.passed === false;
  useEffect(() => { if (!bad) globalThis.dispatchEvent?.(new Event('dd-win')); }, []);
  const score = useCount(r.overall, 0, 150), xp = useCount(p.xp, p.xp - r.xp, 700), money = useCount(p.money, p.money - r.reward, 700), low = xpFor(p.level), pct = Math.max(0, Math.min(100, (xp - low) / (xpFor(p.level + 1) - low) * 100));
  const news = useNews(r);
  return <main class={`win ${bad ? 'win-bad' : ''}`}>
    <header class="win-top"><span class="win-chip"><small>{tr('level', { n: fmt.num(p.level) })}</small><Bar value={pct} />{r.xp > 0 && <b class="win-plus" dir="ltr">+{tr('u_xp', { n: fmt.num(r.xp) })}</b>}</span><span class="win-chip"><b>{fmt.money(Math.round(money))}</b>{r.reward > 0 && <b class="win-plus" dir="ltr">+{fmt.num(r.reward)}</b>}</span></header>
    <section class="win-main">
      <div class="win-grade" role="img" aria-label={`${tr('r_grade')} ${r.grade === 'Fail' ? tr('r_stopped') : r.grade}. ${tr('r_overall')} ${fmt.num(r.overall)}`}><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" /><circle class="win-ring" cx="60" cy="60" r="54" pathLength={100} stroke-dasharray={`${score} 100`} /></svg><b>{r.grade === 'Fail' ? <Icon n="close" size={72} /> : r.grade}</b></div>
      <div class="win-text"><h1>{tr(r.story ? r.story.passed ? 'st_pass' : 'st_fail' : r.completed ? 'r_done' : 'r_stopped')}</h1><p dir="auto">{r.criticalFail ? `${tr('r_critical')}: ${tx(r.criticalFail)}` : r.shift ? /* a shift is played for its pay: what it brought, and what is still missing for the next home */ r.shift.goal ? w(r.shift.goal.left > 0 ? 'sh_pay' : 'sh_ready', { p: fmt.num(r.shift.pay), l: fmt.num(r.shift.goal.left), h: r.shift.goal.name }) : w('sh_plain', { p: fmt.num(r.shift.pay) }) : r.mission ? mission(r.mission).title : tr(`mode_${r.mode}`)}</p>
        <p class="win-facts">{!bad && <Stars score={r.overall} size={30} />}<b>{fmt.num(Math.round(score))}<small> / {fmt.num(100)}</small></b><span>{fmt.dist(r.distance)}</span><span>{fmt.time(r.time)}</span></p></div>
    </section>
    <Chips news={news} onMore={onMore} />
    <footer class="win-acts">{bad ? <Btn look="go" ic="restart" onClick={() => r.story ? void api.story.play() : api.restart()}>{tr(r.story ? 'st_again' : 'r_again')}</Btn> : <Btn look="go" onClick={() => on(r)}>{tr('r_continue')}</Btn>}<Btn class="win-more" ic="flag" onClick={onMore}>{w('r_more')}</Btn>{!r.story && !bad && <Btn ic="restart" onClick={() => api.restart()}>{tr('r_again')}</Btn>}{(bad || r.story) && <Btn data-back ic="home" onClick={() => api.go('menu')}>{tr('open_menu')}</Btn>}</footer>
  </main>;
}

function Details({ r, onBack }: { r: JourneyResult; onBack: () => void }) {
  const { api, tr, tx, mission, watch, fmt } = useUi(), [at, setAt] = useState(-1), [share, setShare] = useState(false), on = useOn();
  const routes = useMemo(() => [{ line: r.path, main: true }], [r]), pins = useMemo<Pin[]>(() => r.incidents.map((i, n) => ({ x: i.x, y: i.y, kind: 'fault', text: String(n + 1), active: n === at })), [r, at]);
  const { w } = usePlay(), news = useNews(r).filter(n => !n.tip), measured = SKILLS.filter(k => r.skills[k] !== null).sort((a, b) => r.skills[a]! - r.skills[b]!);
  return <main class={`results ${r.path.length > 3 ? '' : 'results-bare'}`}>
    <section class="verdict">
      <header class="sheet-sign"><button class="sign-back" data-back aria-label={w('r_less')} onClick={onBack}><Icon n="back" flip /></button><div class="brief-title"><h1>{w('r_more')}</h1><p>{r.mission ? mission(r.mission).title : tr(`mode_${r.mode}`)}</p></div><span class={`grade grade-${r.grade}`} aria-hidden="true">{r.grade === 'Fail' ? <Icon n="close" /> : r.grade}</span></header>
      <div class="sheet-body">
        {r.daily && <DailyParts d={r.daily} time={r.time} />}{r.best && !r.daily && r.best.was !== null && <p class="kept">{w('d_before', { n: fmt.num(Math.round(r.best.was)) })}</p>}{r.shift && <p class="kept" dir="auto">{r.shift.goal ? w(r.shift.goal.left > 0 ? 'sh_pay' : 'sh_ready', { p: fmt.num(r.shift.pay), l: fmt.num(r.shift.goal.left), h: r.shift.goal.name }) : w('sh_plain', { p: fmt.num(r.shift.pay) })} {w('sh_parcels', { k: fmt.num(r.shift.delivered - r.shift.late), n: fmt.num(r.shift.of), s: fmt.num(r.shift.smooth) })}</p>}
        {news.length > 0 && <><h2>{w('r_brought')}</h2><ul class="news">{news.map(n => <li key={n.key}><Piece n={n} /></li>)}</ul></>}
        <h2>{tr('r_skills')}</h2>
        <ul class="ranked">{measured.map(k => <li key={k}><span>{tr(`skill_${k}`)}</span><Bar value={r.skills[k]} tone={r.skills[k]! < 60 ? 'low' : undefined} /><b>{fmt.num(r.skills[k]!)}</b></li>)}</ul>
        {measured.length < SKILLS.length && <p class="hint">{tr('r_not_measured')}: {fmt.list(SKILLS.filter(k => r.skills[k] === null).map(k => tr(`skill_${k}`)))}</p>}
      </div>
      <footer class="sheet-foot"><Btn look="go" onClick={() => on(r)}>{tr('r_continue')}</Btn></footer>
    </section>
    <section class="review">
      {r.path.length > 3 && api.graph && <div class="review-map"><MapView still label={tr('results')} routes={routes} pins={pins} focus={r.path} focusKey={r.id} inset={{ l: 30, r: 30, t: 50, b: 25 }} /><Credit /></div>}
      <div class="sheet-body">
        <div class="acts">{api.clip.len > 0 && <Btn ic="film" onClick={() => watch(-1)}>{tr('rp_all')}</Btn>}{r.path.length > 3 && <Btn ic="camera" onClick={() => setShare(true)}>{w('s_card')}</Btn>}</div>
        <h2>{tr('r_mistakes')}</h2>
        {r.incidents.length ? <ol class="faults">{r.incidents.map((i, n) => <Fault key={n} i={i} n={n} open={at === n} onOpen={() => setAt(at === n ? -1 : n)} />)}</ol> : <p>{tr('r_none')}</p>}
        {r.good.length > 0 && <><h2>{tr('r_good')}</h2><Points ic="check" items={r.good.map(tx)} /></>}
        {r.practice.length > 0 && <><h2>{tr('r_practice')}</h2><Points ic="restart" items={r.practice.map(tx)} /></>}
      </div>
    </section>{share && <ShareCard r={r} onClose={() => setShare(false)} />}
  </main>;
}

/** After a track day: every lap, the best one, and no score. */
function TrackResult({ r, t }: { r: JourneyResult; t: NonNullable<JourneyResult['track']> }) {
  const { api, tr, fmt, lang } = useUi(), { w } = usePlay(), routes = useMemo(() => [{ line: r.path, main: true }], [r]), fresh = t.best !== null && (t.was === null || t.best < t.was);
  return <main class="results results-track">
    <section class="verdict">
      <header class="verdict-sign"><div class="verdict-grade"><Icon n="flag" size={56} /></div><div><h1>{w('t_day')}</h1><p>{w('t_where')}</p><p class="verdict-facts"><span>{fmt.dist(r.distance)}</span><span>{fmt.time(r.time)}</span></p></div></header>
      <div class="sheet-body">
        <dl class="facts"><div><dt dir="ltr">{t.best === null ? '–' : lapText(t.best)}</dt><dd>{t.best === null ? w('t_none') : w(fresh ? 't_best' : 't_record')}</dd></div>{t.was !== null && <div><dt dir="ltr">{lapText(t.was)}</dt><dd>{w('t_was')}</dd></div>}</dl>
        <h2>{w('t_laps')}</h2>{t.laps.length ? <ul class="laps">{t.laps.map(l => <li key={l.no} class={l.time === t.best ? 'lap-top' : ''}><span>{w('t_lap', { n: fmt.num(l.no) })}</span><b dir="ltr">{lapText(l.time)}</b><small>{w(l.clean ? 't_clean' : 't_not')}</small>{l.why && <p>{whyText(l.why, lang)}</p>}</li>)}</ul> : <p>{w('t_nolap')}</p>}
        <p class="hint">{w('t_only')}</p>
      </div>
      <footer class="sheet-foot"><Btn ic="restart" onClick={() => void api.startTrack()}>{tr('r_again')}</Btn><Btn look="go" onClick={() => api.go('menu')} data-back>{tr('r_continue')}</Btn></footer>
    </section>
    <section class="review">{r.path.length > 3 && <div class="review-map"><MapView still label={tr('results')} routes={routes} pins={[]} focus={r.path} focusKey={r.id} inset={{ l: 30, r: 30, t: 50, b: 25 }} /><Credit /></div>}</section>
  </main>;
}

/** Where the points of the daily drive come from. */
function DailyParts({ d, time }: { d: NonNullable<JourneyResult['daily']>; time: number }) {
  const { fmt } = useUi(), { w } = usePlay(), better = d.was === null || d.score > d.was;
  return <section class="daily-parts"><h2>{w('d_result')} <b>{fmt.num(d.score)}</b></h2>
    <p>{better ? w('d_new') : w('d_before', { n: fmt.num(d.was!) })}. {w('d_streak')}: {fmt.num(d.days)}</p>
    <ul class="ranked">{(['rules', 'smooth', 'lane', 'time'] as const).map(k => <li key={k}><span>{w(`d_${k}`)} <small>{fmt.num(SHARE[k] * 100)}%</small></span><Bar value={d.parts[k]} tone={d.parts[k] < 60 ? 'low' : undefined} /><b>{fmt.num(d.parts[k])}</b></li>)}</ul>
    {d.parts.over > 0 && <p><Icon n="hazard" size={18} /> {w('d_over')}: <b dir="ltr">-{fmt.num(d.parts.over)}</b></p>}{d.parts.time < 100 && <p>{w(time < d.window.early ? 'd_early' : 'd_late')} {w('d_window', { a: fmt.timer(d.window.early), b: fmt.timer(d.window.late) })}</p>}
  </section>;
}

function Fault({ i, n, open, onOpen }: { i: Incident; n: number; open: boolean; onOpen: () => void }) {
  const { api, watch, tr, tx, fmt } = useUi(), road = useRoadNames()(i.road)[0], p = i.penalty, ver = p?.verification === 'verified_primary' || p?.verification === 'verified_secondary' ? p.verification : 'other';
  return <li class={`fault fault-${i.severity}`}>
    <button class="fault-head" aria-expanded={open} onClick={onOpen}><span class="fault-n">{n + 1}</span><span class="row-main"><b>{tx(i.title)}</b><small>{fmt.list([road, i.count > 1 ? tr('r_times', { n: i.count }) : ''].filter(Boolean))}</small></span><span class="sev">{tr(`sev_${i.severity}`)}</span><Icon n="down" size={20} /></button>
    {open && <div class="fault-body"><p>{tx(i.detail)}</p>
      <dl><dt>{tr('r_why')}</dt><dd>{tx(i.why)}</dd><dt>{tr('r_fix')}</dt><dd>{tx(i.fix)}</dd></dl>
      {api.clip.marks[n] >= 0 && <Btn ic="film" onClick={() => watch(n)}>{tr('r_replay')}</Btn>}
      {p && <div class="law"><h3>{tr('r_law')}</h3><small>{tr('r_law_d')}</small><p>{fmt.list([p.fine === null ? tr('r_no_amount') : tr('r_fine', { p: fmt.money(p.fine) }), p.points ? tr('r_points', { n: p.points }) : ''].filter(Boolean))}</p>{p.note && <p>{tx(p.note)}</p>}<small class="ver"><Icon n={ver === 'verified_primary' ? 'check' : 'info'} size={16} />{tr(`ver_${ver}`)}</small></div>}
    </div>}
  </li>;
}
