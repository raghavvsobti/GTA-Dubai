import '../css/sights.css';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { awardCount, awardDone, endPoint, findSights, nameIn, seenIn, type Sight, type SightsApi, type SightTag } from '../../game/sights';
import { photosIn } from '../../game/photos';
import { AWARDS, inLang, TOURS, UI } from '../../game/sightsText';
import { useStore, useUi } from '../ctx';
import { dict } from '../i18n';
import { Icon, type IconName } from '../icons';
import { photoOf } from '../art';
import { Orbit } from '../Orbit';
import { Bar, Btn, Empty, Pic, Seg, Sheet, Tabs, Tile } from '../parts';

type Tag = SightTag | 'all' | 'todo';
type Tab = 'places' | 'tours' | 'rewards';
const TAGS: Tag[] = ['all', 'todo', 'towers', 'old', 'beach', 'park', 'mall', 'museum', 'nature'];
const STATE: Record<Sight['status'], IconName> = { open: 'check', closed: 'close', moved: 'swap', unverified: 'info' };

const useWord = () => { const { lang } = useUi(); return (k: keyof typeof UI, p?: Record<string, string | number>) => inLang(UI[k], lang, p); };
const useDay = () => { const { lang } = useUi(); return (d: string) => new Date(`${d}${'-01-01'.slice(d.length - 4)}T12:00:00Z`).toLocaleDateString(dict(lang).locale, { year: 'numeric', ...(d.length > 4 ? { month: 'short' } : {}), ...(d.length > 7 ? { day: 'numeric' } : {}) }); };

/** Your own picture of a place while the tile is on the screen, or an empty string. */
function useOwn(n: number, taken: boolean) {
  const { api } = useUi(), [url, set] = useState(''); useEffect(() => { let u = '', on = taken; if (taken) void api.photoOf(n).then(b => { if (b && on) set(u = URL.createObjectURL(b)); }); return () => { on = false; set(''); if (u) URL.revokeObjectURL(u); }; }, [n, taken]); return url;
}
/** Picture with the number of the place, like an exit number on a sign. Without a picture the number stands alone. */
function Photo({ s, big }: { s: Sight; big?: boolean }) {
  const { api } = useUi(), w = useWord(), own = useOwn(s.n, photosIn(useStore(api.profile).discovered).has(s.n)), [gone, set] = useState(false); useEffect(() => set(false), [s.n]);
  if (own) return <span class={`sight-pic ${big ? 'sight-pic-big' : ''}`}><img src={own} alt="" onError={() => set(true)} /><b>{s.n}</b><span class="tile-tag"><Icon n="camera" size={16} />{w('yours')}</span></span>;
  return <span class={`sight-pic ${big ? 'sight-pic-big' : ''}`} aria-hidden="true">{!gone && <img src={photoOf(s.n)} alt="" width={480} height={300} loading={big ? 'eager' : 'lazy'} decoding="async" onError={() => set(true)} />}<b>{s.n}</b></span>;
}
function State({ s }: { s: Sight }) {
  const w = useWord(), day = useDay(), { lang } = useUi(); return <span class={`sight-state sight-${s.status}`}><Icon n={STATE[s.status]} size={16} /><span><b>{w(s.status)}</b>{lang === 'ar' ? '، ' : ', '}{s.checked ? w('on', { d: day(s.checked) }) : s.dated ? w('dated', { d: day(s.dated) }) : w('undated')}</span></span>;
}

export function Sights({ sights }: { sights: SightsApi }) {
  const { api, tab, lang } = useUi(), w = useWord(), list = useStore(sights.list), view = useStore(sights.view), p = useStore(api.profile), seen = useMemo(() => seenIn(p.discovered), [p.discovered]), photos = useMemo(() => photosIn(p.discovered), [p.discovered]);
  const [part, setPart] = useState<Tab>(tab === 'tours' || tab === 'rewards' ? tab : 'places'), [q, setQ] = useState(''), [tag, setTag] = useState<Tag>('all'), [near, setNear] = useState(false), [pick, setPick] = useState<number | null>(+tab || null), top = useRef(0), last = useRef(0);
  useEffect(() => () => { void sights.show(null); }, []);
  const from = sights.from(), dist = (s: Sight) => Math.hypot(s.x - from.x, s.y - from.y);
  const shown = useMemo(() => { const l = findSights(list, q), a = (q.trim() ? l : list).filter(s => tag === 'all' || (tag === 'todo' ? !seen.has(s.n) : s.tags.includes(tag))); return near ? [...a].sort((x, y) => dist(x) - dist(y)) : a; }, [list, q, tag, near, seen, from.x, from.y, lang]);
  const s = pick === null ? null : list.find(x => x.n === pick) ?? null, open = (n: number) => { last.current = n; setPick(n); };
  if (s && view) return <PlaceView s={s} sights={sights} near={shown.length > 1 && shown.includes(s) ? shown : list} onPick={open} />;
  if (s) return <Card s={s} sights={sights} seen={seen.has(s.n)} onBack={() => setPick(null)} />;
  return <Sheet wide title="p_places" note={<div class="sight-sum"><b>{w('seenOf', { n: seen.size, of: sights.total })} · {w('photosOf', { n: photos.size, of: sights.total })}</b><Bar value={seen.size / sights.total * 100} /></div>} side={<Tabs label={w('places')} value={part} onPick={setPart} items={(['places', 'tours', 'rewards'] as const).map(id => ({ id, label: w(id) }))} />}>
    {part === 'tours' ? <Tours sights={sights} seen={seen} /> : part === 'rewards' ? <Rewards seen={seen} /> : !list.length ? <Empty ic="pin">{w('empty')}</Empty> : <>
      <div class="sight-find"><label class="search"><Icon n="search" size={20} /><input type="search" placeholder={w('search')} aria-label={w('search')} value={q} onInput={e => setQ(e.currentTarget.value)} /></label>
        <div class="toggles chips" role="group" aria-label={w('filter')}><button class="toggle" aria-pressed={near} onClick={() => setNear(!near)}><Icon n="locate" size={16} />{w('near')}</button>{TAGS.map(k => <button key={k} class="toggle" aria-pressed={k === tag} onClick={() => setTag(k)}>{w(k)}</button>)}</div></div>
      <p class="sr" aria-live="polite">{w('found', { n: shown.length })}</p>
      {shown.length ? <Tiles list={shown} seen={seen} photos={photos} dist={dist} top={top} last={last.current} onPick={open} /> : <Empty ic="search">{w('none')}</Empty>}
      <p class="hint">{w('line')} {w('how')}</p>
    </>}
  </Sheet>;
}

/** All tiles stay in the page, so search in page, screen readers and arrow keys reach every one. The browser lays out and paints only those on the screen (content-visibility). */
function Tiles({ list, seen, photos, dist, top, last, onPick }: { list: Sight[]; seen: Set<number>; photos: Set<number>; dist: (s: Sight) => number; top: { current: number }; last: number; onPick: (n: number) => void }) {
  const box = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const b = box.current!.closest('.sheet-body') as HTMLElement; b.scrollTop = top.current; if (last) box.current!.querySelector<HTMLElement>(`[data-n="${last}"]`)?.focus({ preventScroll: true });
    const keep = () => { top.current = b.scrollTop; }; b.addEventListener('scroll', keep, { passive: true }); return () => b.removeEventListener('scroll', keep);
  }, []);
  return <ul class="tiles sights" ref={box}>{list.map(s => <SightTile key={s.n} s={s} seen={seen.has(s.n)} photo={photos.has(s.n)} dist={dist(s)} onPick={onPick} />)}</ul>;
}
function SightTile({ s, seen, photo, dist, onPick }: { s: Sight; seen: boolean; photo: boolean; dist: number; onPick: (n: number) => void }) {
  const { lang, area, fmt } = useUi(), w = useWord(), own = useOwn(s.n, photo);
  return <li class="sight"><Tile data-n={s.n} art={own || photoOf(s.n)} title={nameIn(s, lang)} onClick={() => onPick(s.n)} tag={photo ? <><Icon n="camera" size={16} />{w('yours')}</> : seen && <><Icon n="flag" size={16} />{w('seen')}</>}
    sub={s.status === 'open' ? <span>{area(s.district)} · {fmt.dist(dist)}</span> : <><Icon n={STATE[s.status]} size={16} /><span>{w(s.status)} · {fmt.dist(dist)}</span></>} /></li>;
}

/** Straight to the drive, with guidance. The road ends at the point that the map build found for the place. */
function useDriveTo(sights: SightsApi) { const { api } = useUi(); return (s: Sight) => { void sights.show(null); void api.start({ mode: 'navigate', to: endPoint(s) }); }; }

function Card({ s, sights, seen, onBack }: { s: Sight; sights: SightsApi; seen: boolean; onBack: () => void }) {
  const { api, tr, tx, area, fmt, lang } = useUi(), w = useWord(), go = useDriveTo(sights), ok = api.licensed(), head = useRef<HTMLHeadingElement>(null), [road, setRoad] = useState<{ d: number; t: number } | null | undefined>(undefined);
  const at = lang === 'ar' ? 1 : lang === 'hi' ? 2 : 0, look = s.look[at] ?? '', other = lang === 'ar' ? s.name : s.ar;
  // The card shows first, the route search follows.
  useEffect(() => { head.current?.focus({ preventScroll: true }); const id = setTimeout(() => { const r = api.plan(null, endPoint(s), [], {})[0]; setRoad(r ? { d: r.length, t: r.time } : null); }, 60); return () => clearTimeout(id); }, [s.n]);
  return <Sheet title="p_places" onBack={onBack} foot={<>{sights.canShow() && <Btn ic="camera" onClick={() => void sights.show(s.n)}>{w('show')}</Btn>}<Btn look="go" ic="play" disabled={!ok} onClick={() => go(s)}>{ok ? w('drive') : tr('needs_licence')}</Btn></>}>
    <article class="sight-card">
      <Photo s={s} big />
      <div><h2 ref={head} tabIndex={-1}><span class="sr">{w('number', { n: s.n })}. </span>{nameIn(s, lang)}</h2>{other && <p lang={lang === 'ar' ? 'en' : 'ar'} dir={lang === 'ar' ? 'ltr' : 'rtl'} class="sight-other">{other}</p>}</div>
      <p class={`sight-seen ${seen ? '' : 'sight-not'}`}><Icon n={seen ? 'flag' : 'pin'} size={20} /><span>{w(seen ? 'seen' : 'unseen')}</span></p>
      {look && <p>{look}</p>}
      <dl class="sight-facts">
        <div><dt>{w('state')}</dt><dd><State s={s} /></dd></div><div><dt>{w('district')}</dt><dd>{area(s.district)}</dd></div>
        {s.inside && <div><dt>{w('inside')}</dt><dd>{s.inside[at] || s.inside[0]}</dd></div>}
        <div><dt>{w('route')}</dt><dd>{road === undefined ? tr('b_loading') : road ? w('routeV', { d: fmt.dist(road.d), t: fmt.time(road.t) }) : w('noRoute')}</dd></div>
        {s.walk > 60 && <div><dt>{w('walk')}</dt><dd>{fmt.dist(s.walk)}</dd></div>}
      </dl>
      <details class="sight-src"><summary>{w('sources')}</summary><p><b>{w('srcPos')}</b> <span dir="auto">{tx(s.src)}</span></p><p><b>{w('state')}</b> <span dir="auto">{tx(s.status_src)}</span></p></details>
    </article>
  </Sheet>;
}

/** The real scene fills the screen and the camera circles the place. A plate at the bottom holds the controls. */
function PlaceView({ s, sights, near, onPick }: { s: Sight; sights: SightsApi; near: Sight[]; onPick: (n: number) => void }) {
  const { api, tr, lang } = useUi(), w = useWord(), v = useStore(sights.view), go = useDriveTo(sights), i = near.findIndex(x => x.n === s.n), night = !!v?.night;
  const step = (d: number) => { const n = near[(i + d + near.length) % near.length].n; onPick(n); void sights.show(n, night); }, turn = (d: number) => api.orbit(d * 90, 0);
  return <main class="sight-view" aria-label={nameIn(s, lang)}><Orbit />
    <button class="tool sight-turn" style={{ left: 'var(--l)' }} aria-label={w('left')} onClick={() => turn(-1)}><Icon n="back" /></button><button class="tool sight-turn" style={{ right: 'var(--rt)' }} aria-label={w('right')} onClick={() => turn(1)}><Icon n="chevron" /></button>
    <section class="sight-plate">
      <header><button class="sign-back" aria-label={w('back')} data-back onClick={() => void sights.show(null)}><Icon n="back" flip /></button><h1><small>{s.n}</small> {nameIn(s, lang)}</h1></header>
      <div class="sight-wait" aria-live="polite">{v?.failed ? <>{w('failed')} <Btn look="quiet" onClick={() => void sights.show(s.n, night)}>{tr('retry')}</Btn></> : !v?.ready ? w('wait') : <State s={s} />}</div>
      <div class="acts"><Btn ic="prev" onClick={() => step(-1)}>{w('prev')}</Btn><Btn ic="next" onClick={() => step(1)}>{w('next')}</Btn>
        <Seg label={w('light')} value={night ? 'n' : 'd'} onPick={k => void sights.show(s.n, k === 'n')} items={[{ id: 'd', label: w('day') }, { id: 'n', label: w('night') }]} />
        <Btn look="go" ic="play" disabled={!api.licensed()} onClick={() => go(s)}>{api.licensed() ? w('drive') : tr('needs_licence')}</Btn></div>
    </section>
  </main>;
}

function Tours({ sights, seen }: { sights: SightsApi; seen: Set<number> }) {
  const { api, tr, open, lang, fmt } = useUi(), w = useWord(), p = useStore(api.profile), list = sights.list.value;
  return <div class="cards sight-tours">{TOURS.map(t => { const m = api.missions.find(x => x.id === t.id), stops = t.stops.map(n => list.find(s => s.n === n)), locked = !api.licensed() ? tr('needs_licence') : t.level > p.level ? tr('needs_level', { n: t.level }) : ''; return <article key={t.id} class="sight-tour">
    <div class="sight-head"><Pic src={photoOf(t.stops.at(-1)!)} /><span class="tile-tag">{fmt.money(t.reward)}</span><h2>{t.title[lang]}</h2></div><p>{t.brief[lang]}</p>
    <ol aria-label={w('stops')}>{stops.map((s, i) => <li key={t.stops[i]}><i>{i + 1}</i><span>{s ? nameIn(s, lang) : w('number', { n: t.stops[i] })}</span>{seen.has(t.stops[i]) && <><Icon n="flag" size={16} /><span class="sr">{w('seen')}</span></>}</li>)}</ol>
    {!m ? <p class="hint">{w('soon')}</p> : locked ? <p class="sight-shut"><Icon n="lock" size={18} />{locked}</p> : <Btn look="go" ic="road" onClick={() => open('missions', t.id)}>{w('brief')}</Btn>}
  </article>; })}</div>;
}

function Rewards({ seen }: { seen: Set<number> }) {
  const { lang, fmt } = useUi(), w = useWord();
  return <><p class="hint">{w('how')}</p><ul class="cards">{AWARDS.map(a => { const [n, of] = awardCount(a, seen), done = awardDone(a, seen); return <li key={a.id} class="sight-award"><header><b>{a.name[lang]}</b><b>{fmt.money(a.money)}</b></header><p>{a.what[lang]}</p><div><Bar value={n / of * 100} /><span>{done ? <><Icon n="check" size={16} /> {w('done')}</> : w('of', { n, of })}</span></div></li>; })}</ul></>;
}
