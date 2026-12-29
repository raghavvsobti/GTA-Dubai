/** The race setup: one screen. The courses on one side, the chosen one on the real map in the middle, the choices and the way to the start on the other side. */
import '../css/race.css';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { dubaiDay } from '../../game/play/daily';
import { COURSES, course, type CourseKind } from '../../game/race/courses';
import { airs, DAILY_PAY, daily, FIRST, fits, HOURS, key, LEVEL_IDS, nearHour, onCourse, raceCars, settle, sizes, surprise, type Hour, type RaceSetup } from '../../game/race/setup';
import { at3, clock, rw, type RW } from '../../game/race/words';
import { useStore, useUi } from '../ctx';
import { Icon, SKY_ICON } from '../icons';
import { MapView } from '../map/MapView';
import type { Pin } from '../map/view';
import { Btn, Seg } from '../parts';
import { Hints } from '../play/Hints';
import { CarList as Garage } from './CarList';

const KINDS: CourseKind[] = ['road', 'loop', 'track', 'sand'];
/** Buttons side by side, one of them chosen. */
function Chips<T extends string | number>({ label, items, value, onPick }: { label: string; items: { id: T; text: string; ic?: import('../icons').IconName }[]; value: T; onPick: (v: T) => void }) {
  return <fieldset class="race-row"><legend>{label}</legend><div class="race-chips">{items.map(i => <button type="button" key={i.id} class="toggle" aria-pressed={i.id === value} onClick={() => onPick(i.id)}>{i.ic && <Icon n={i.ic} size={18} />}{i.text}</button>)}</div></fieldset>;
}
/** The shape of a course as a small sign, north up. */
export function Shape({ id, size = 44, dots, hues }: { id: string; size?: number; dots?: number[]; hues?: string[] }) {
  const { api } = useUi(), c = api.race.course(id), q = useMemo(() => { if (!c) return null; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < c.n; i++) { x0 = Math.min(x0, c.x[i]); x1 = Math.max(x1, c.x[i]); y0 = Math.min(y0, c.y[i]); y1 = Math.max(y1, c.y[i]); } const k = 88 / Math.max(x1 - x0, y1 - y0, 1), X = (x: number) => 50 + (x - (x0 + x1) / 2) * k, Y = (y: number) => 50 - (y - (y0 + y1) / 2) * k, step = Math.max(1, Math.floor(c.n / 160)); let d = ''; for (let i = 0; i < c.n; i += step) d += `${d ? 'L' : 'M'}${X(c.x[i]).toFixed(1)} ${Y(c.y[i]).toFixed(1)}`; return { d: c.loop ? `${d}Z` : d, X, Y }; }, [c]);
  if (!c || !q) return <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" />; const at = (u: number) => { const s = c.from + u * (c.loop ? c.len : c.len - c.from), i = Math.min(c.n - 1, Math.floor(s / c.step) % c.n); return [q.X(c.x[i]), q.Y(c.y[i])]; };
  return <svg class="race-shape" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true"><path d={q.d} />{dots?.map((u, i) => { const [x, y] = at(u), me = i === dots.length - 1; return <circle key={i} cx={x} cy={y} r={me ? 6.5 : 4.5} fill={me ? '#ffc629' : hues?.[i]} class={me ? 'race-me' : ''} />; })}</svg>;
}

export function RaceSetupScreen() {
  const { api, lang, tr, tx, back, fmt } = useUi(), w = (k: RW, o?: Record<string, string | number>) => rw(k, lang, o), ready = useStore(api.race.ready), p = useStore(api.profile), save = api.race.save(), mine = p.cars[p.activeCar]?.spec;
  const [s, put] = useState<RaceSetup>(() => settle(api.race.last() ?? { ...FIRST, car: mine ?? FIRST.car })), [cars, setCars] = useState(false), [bad, setBad] = useState(false), [kind, setKind] = useState<CourseKind>(course(s.course)?.kind ?? 'road'), i = at3(lang), day = dubaiDay(), today = useMemo(() => daily(day), [day]);
  useEffect(() => { api.race.load().then(() => put(v => settle(v, api.race.course(v.course)))).catch(() => setBad(true)); }, []);
  const d = course(s.course)!, set = (o: Partial<RaceSetup>) => put(v => ({ ...v, ...o })), go = (id: string) => put(v => onCourse(v, id, api.race.course(id), mine)), all = (v: RaceSetup) => { put(settle(v, api.race.course(v.course))); setKind(course(v.course)!.kind); };
  const look = useMemo(() => ready ? api.race.look(s) : null, [ready, s]), c = look?.c, spec = api.cars.find(q => q.id === s.car), fit = fits(s.car, d), why = (id: string) => fits(id, d) === 'stuck' ? w('stuck') : null, best = save.best[key(s)];
  const line = useMemo(() => { if (!c || !look) return new Float32Array(0); const a = c.loop ? 0 : Math.floor(c.from / c.step), b = c.loop ? c.n + 1 : Math.min(c.n, Math.ceil((c.from + look.metres) / c.step)), l = new Float32Array((b - a) * 2); for (let k = a; k < b; k++) { l[(k - a) * 2] = c.x[k % c.n]; l[(k - a) * 2 + 1] = c.y[k % c.n]; } return l; }, [c, look?.metres]);
  /* the desert has no names: the picture goes out until a road comes in */ const focus = useMemo(() => { if (!c?.sand || !line.length) return line; const x = Array.from(line).filter((_, k) => !(k % 2)), y = Array.from(line).filter((_, k) => k % 2), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y), m = Math.max(x1 - x0, y1 - y0) * .6; return new Float32Array([x0 - m, y0 - m, x1 + m, y1 + m]); }, [line]);
  const routes = useMemo(() => line.length ? [{ line, main: true }] : [], [line]), pins = useMemo<Pin[]>(() => { if (!c || !look) return []; const at = (m: number) => { const k = Math.min(c.n - 1, Math.floor(m / c.step) % c.n); return { x: c.x[k], y: c.y[k] }; }; return [{ ...at(c.from), kind: 'from' }, ...(c.loop ? [] : [{ ...at(c.from + look.metres), kind: 'to' as const }]), { ...at(look.where), kind: 'tag', text: w('kmh', { n: fmt.num(Math.round(look.top * 3.6 / 5) * 5) }) }]; }, [c, look, lang]);
  const roads = useRef<HTMLUListElement>(null), minutes = (n: number) => n === 1 ? w('about_one') : n === 2 ? w('about_two') : w(n > 10 ? 'about_many' : 'about', { n: fmt.num(n) }); useEffect(() => { roads.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' }); }, [s.course, kind, ready, cars]);
  if (cars) return <Garage title={w('car')} car={s.car} onPick={car => set({ car })} cars={raceCars} why={d.sand ? why : undefined} anyway go={{ text: w('choose_car'), ic: 'check', act: () => setCars(false) }} onBack={() => setCars(false)} />;
  const list = COURSES.filter(q => q.kind === kind), size = (n: number) => d.laps ? n === 1 ? w('one_lap') : w('n_laps', { n: fmt.num(n) }) : n ? w('km', { n: fmt.num(n) }) : w('all', { n: fmt.num(c ? (c.len - c.from - 260) / 1000 : 0, 0) }), stars = ['', 'm1', 'm2', 'm3'] as const, isToday = JSON.stringify(settle(today)) === JSON.stringify(settle({ ...s, car: today.car, level: today.level, tyres: today.tyres })), done = save.daily?.day === day ? save.daily.place : 0;
  return <main class="race-page">
    <MapView still label={`${w('map')}: ${d.name[i]}`} routes={routes} pins={pins} focus={focus} focusKey={`${s.course}/${s.size}/${line.length}`} inset={{ l: 24, r: 24, t: 24, b: 110 }} />
    <section class="race-roads" aria-label={w('road')}>
      <header class="sheet-sign"><button type="button" class="sign-back" aria-label={tr('back')} data-back onClick={back}><Icon n="back" flip /></button><div class="brief-title"><h1>{w('title')}</h1></div></header>
      <nav class="race-kinds" aria-label={w('road')}>{KINDS.map(k => <button type="button" key={k} class="toggle" aria-pressed={k === kind} onClick={() => { setKind(k); if (d.kind !== k) go(COURSES.find(q => q.kind === k)!.id); }}>{w(`k_${k}`)}</button>)}</nav>
      <ul ref={roads}>{list.map(q => { const m = save.medals[q.id] ?? 0, l = api.race.course(q.id); return <li key={q.id}><button type="button" aria-pressed={q.id === s.course} onClick={() => go(q.id)}><Shape id={q.id} /><span><b dir="auto">{q.name[i]}</b><small>{l ? w('km', { n: fmt.num(l.len / 1000, 1) }) : ''}{m > 0 && <em data-m={m}>{w(stars[m] as RW)}</em>}</small></span></button></li>; })}</ul>
    </section>
    <section class="race-facts" aria-live="polite"><div><h2 dir="auto">{d.name[i]}</h2><p dir="auto">{d.line[i]} {d.sand ? w('guess') : d.kind !== 'track' ? w('closed') : ''}</p></div>
      {look && <dl><div><dt>{w('km', { n: fmt.num(look.metres / 1000, 1) })}</dt><dd>{w('length')}</dd></div><div><dt>{fmt.num(look.bends)}</dt><dd>{w('turns')}</dd></div><div><dt>{w('kmh', { n: fmt.num(Math.round(look.top * 3.6 / 5) * 5) })}</dt><dd>{w('top')}, {w('km', { n: fmt.num(Math.max(0, (look.where - (c!.loop ? 0 : c!.from)) / 1000), 1) })}</dd></div><div><dt>{minutes(Math.max(1, Math.round(look.time / 60)))}</dt><dd>{best ? <>{w('best')} <bdi dir="ltr">{clock(best.t)}</bdi></> : w('none')}</dd></div></dl>}</section>
    <section class="race-opts" aria-label={w('title')}><div class="race-scroll">
      <div class="race-quick"><Btn ic="star" onClick={() => all(surprise(Math.random, s))}>{w('surprise')}</Btn><button type="button" class="btn btn-plain" aria-pressed={isToday} onClick={() => all({ ...today, car: fits(s.car, course(today.course)!) === 'stuck' ? today.car : s.car })}><span>{w('daily')}<small>{done ? w('daily_done', { n: fmt.num(done) }) : w('daily_pay', { n: fmt.num(DAILY_PAY) })}</small></span></button></div>
      <button type="button" class="race-car" onClick={() => setCars(true)}><span><small>{w('car')}</small><b dir="auto">{spec ? tx(spec.name) : s.car}</b>{fit !== 'good' && <em><Icon n="info" size={18} />{w(fit === 'stuck' ? 'stuck' : 'so')}</em>}</span><i>{w('change')}</i></button>
      <Chips label={w('weather')} value={s.weather} onPick={weather => set({ weather })} items={airs(d).map(id => ({ id, text: w(id as RW), ic: SKY_ICON[id] }))} />{(s.weather === 'rain' || s.weather === 'storm' || s.weather === 'fog' || s.weather === 'sandstorm') && <p class="race-hint">{w(s.weather === 'rain' || s.weather === 'storm' ? 'wet_n' : 'blind_n')}</p>}
      <Chips label={w('time')} value={nearHour(s.hour)} onPick={h => set({ hour: HOURS[h] })} items={(Object.keys(HOURS) as Hour[]).map(id => ({ id, text: w(id) }))} />
      <Chips label={w(d.laps ? 'laps' : 'length')} value={s.size} onPick={n => set({ size: n })} items={sizes(d, c ?? null).map(id => ({ id, text: size(id) }))} />
      <Chips label={w('rivals')} value={s.rivals} onPick={rivals => set({ rivals })} items={[1, 2, 3, 4, 5, 6, 7].map(id => ({ id, text: fmt.num(id) }))} />
      <Chips label={w('level')} value={s.level} onPick={level => set({ level })} items={LEVEL_IDS.map(id => ({ id, text: w(id) }))} /><p class="race-hint">{w(`${s.level}_n` as RW)}</p>
      <fieldset class="race-row"><legend>{w('tyres')}</legend><Seg label={w('tyres')} value={s.tyres} onPick={tyres => set({ tyres })} items={[{ id: 'road', label: w('full') }, { id: 'soft', label: w('soft') }]} /></fieldset>{(d.sand || s.tyres === 'soft') && <p class="race-hint">{w(d.sand ? s.tyres === 'soft' ? 'soft_sand' : 'full_sand' : 'soft_road')}</p>}
    </div><footer class="sheet-foot">{bad && <p class="race-no"><Icon n="info" size={20} />{w('failed')}</p>}<Btn look="go" ic="play" disabled={!c} onClick={() => void api.race.start(s)}>{w('start')}</Btn></footer></section>
    <Hints items={['ok', 'back']} />
  </main>;
}
