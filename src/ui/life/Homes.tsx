import type { HomePose, HomeTour, HomeView } from '../../game/story/homeTour';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { useSize, useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { MapView } from '../map/MapView';
import type { Pin } from '../map/view';
import { hasWebGL, Orbit } from '../Orbit';
import { ART, photoOf, usePhotos } from '../art';
import { Btn, Frame, Pic, Seg, useInRow } from '../parts';
import { Amount, Bill, useLife } from './parts';
import { Plan } from './Plan';
import { ROOM_SIZE } from '../../core/roomSize';
import type { PropertySpec } from '../../game/api';
import { homes, mayMove, missionPay, moveCost, type Home, type HomeStep } from '../../game/life';

const STEPS: HomeStep[] = [1, 2, 3, 4, 5];
type HomeCard = Omit<Home, 'name'> & { name: Home['name'] | string; /** id among the properties of the player, '' for a home to rent */ mine: string };
/** A small home from an older save. Its owner keeps it, nobody else sees it. */
/** The picture of a home shows its area: the view from its own window where the game has one, else a place that fits. */
const view = (n: string) => `./assets/rooms/1024/homes_${n}_day.webp`, AREA: Record<string, string> = { 'jvc-studio': view('jvc'), 'jvc-one': view('jvc'), 'jvc-two': view('jvc'), 'marina-one': view('marina'), 'marina-two': view('canal'), marina: view('marina'), downtown: view('downtown'), bay: photoOf(26), palm: photoOf(6), jumeirah: photoOf(77), deira: photoOf(27), mirdif: ART.free, karama: ART.free, 'part-karama': ART.free };
const kept = (q: PropertySpec): HomeCard => ({ id: `own-${q.id}`, mine: q.id, step: 5, name: q.name, district: q.district, x: q.x, y: q.y, room: q.kind === 'studio' ? 'studio' : 'onebed', rent: 0, price: q.price, garage: q.garage });
/** The ladder from the partition to a home of your own. */
export function Homes() {
  const { api, lang, tr, area, fmt, toast } = useUi(), { w, txt } = useLife(), p = useStore(api.profile), life = useStore(api.life.state), list = useMemo<HomeCard[]>(() => { const all = homes().map(h => ({ ...h, mine: h.step === 5 ? h.id : '' })); return [...all, ...api.properties.filter(q => p.properties.includes(q.id) && !all.some(h => h.mine === q.id)).map(kept)]; }, [p.properties]), mine = list.find(h => life.home ? h.id === life.home : !!h.mine && h.mine === p.home), home = mine?.id;
  const next = mine && STEPS[mine.step] ? list.find(h => h.step === mine.step + 1) : undefined, [id, setId] = useState((next ?? mine ?? list[0])?.id), pick = list.find(h => h.id === id), [step, setStep] = useState<HomeStep>(pick?.step ?? 1), [side, setSide] = useState<'room' | 'map'>('room');
  const pins = useMemo<Pin[]>(() => list.map(h => ({ x: h.x, y: h.y, kind: h.id === home || p.properties.includes(h.mine) ? 'home' : 'forsale', active: h.id === id })), [list, id, home, p.properties]);
  const spot = usePhotos(), photo = (h: HomeCard) => AREA[h.mine || h.id] ?? spot(h), show = (h: HomeCard) => { setId(h.id); setStep(h.step); }, unfold = (n: HomeStep) => { setStep(n); const h = pick?.step === n ? pick : list.find(x => x.id === home && x.step === n) ?? list.find(x => x.step === n); if (h) setId(h.id); };
  const near = (x: number, y: number) => { const h = [...list].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (h) show(h); };
  const own = !!pick && p.properties.includes(pick.mine), sale = pick?.step === 5, cost = pick ? moveCost(p, own ? pick.mine : pick.id) : null, short = cost?.short ?? 0, pay = useMemo(() => missionPay(p), [p.level]), runs = pay > 0 ? Math.ceil(short / pay) : 0, free = mayMove(p), pays = sale ? api.properties.find(q => q.id === pick.mine)?.rent ?? 0 : 0;
  const move = () => { if (!pick) return; if (own) { api.setHome(pick.mine); toast(w('moved')); } else toast(api.life.move(pick.id) ? w('moved') : tr('buy_failed')); };
  const act = !pick || pick.id === home ? undefined : !free ? <p class="show-short"><Icon n="lock" size={20} />{w('later')}</p> : short > 0 ? <p class="show-short"><Icon n="lock" size={20} />{w('short', { m: fmt.money(short) })}</p>
    : sale && !own ? <Btn look="go" onClick={move}>{tr('buy_for', { p: fmt.money(pick.price!) })}</Btn> : <Btn look="go" ic="home" onClick={move}>{w('move')}</Btn>, live = <><Icon n="home" size={16} />{w('here')}</>;
  return <Frame title="homes" cls="lf-homes" note={<Seg label={w('show')} value={side} onPick={setSide} items={[{ id: 'room', label: w('room') }, { id: 'map', label: w('map') }]} />} act={act}
    view={side === 'map' ? <div class="show-view lf-map"><MapView label={tr('homes')} pins={pins} focus={pick ? [pick.x, pick.y] : list.flatMap(h => [h.x, h.y])} focusKey={pick?.id ?? ''} maxK={.09} inset={{ l: 20, r: 20, t: 20, b: 20 }} onTap={near} /></div> : pick ? <RoomView key={pick.id + String(pick.id === home)} home={pick} art={photo(pick)} /> : null}
    card={pick && <><header><h2 dir="auto">{txt(pick.name)}</h2><small>{area(pick.district)}</small></header>{pick.id === home && <p class="lf-here">{live}</p>}
      <div class="lf-what"><p>{w(`h${pick.step}_note`)}</p><Plan step={pick.step} /></div>{!(sale && !pick.price) && <p class="lf-price"><b>{sale ? fmt.money(pick.price!) : w('month', { m: fmt.money(pick.rent) })}</b></p>}
      {pick.id !== home && cost && (own ? cost.back > 0 : true) && <Bill>{!own && <Amount label={w(sale ? 'price' : 'first')} n={cost.first} />}{!sale && <Amount label={w('deposit')} n={cost.deposit} />}{cost.back > 0 && <Amount label={w('back')} n={cost.back} sign="-" />}<Amount label={w(cost.pay < 0 ? 'get' : 'pay')} n={Math.abs(cost.pay)} kind="sum" />{cost.keep > 0 && <Amount label={w('keep')} n={cost.keep} kind="side" />}<Amount label={w('have')} n={p.money} kind="side" /></Bill>}
      {free && pick.id !== home && short > 0 && runs > 0 && <p>{runs === 1 ? w('mission1', { m: fmt.money(pay) }) : w('missions', { n: fmt.num(runs), m: fmt.money(pay) })}</p>}
      {(pick.garage > 0 || pays > 0) && <p class="show-note">{[pick.garage > 0 && tr('garage_n', { n: fmt.num(pick.garage) }), pays > 0 && tr('rent_out', { p: fmt.money(pays) })].filter(Boolean).join(lang === 'hi' ? '। ' : '. ')}</p>}</>}
    steps={<div class="toggles chips" role="group" aria-label={w('ladder')}>{STEPS.filter(n => list.some(h => h.step === n)).map(n => <button key={n} type="button" class="toggle lf-head" aria-pressed={n === step} aria-current={mine?.step === n ? 'step' : undefined} onClick={() => unfold(n)}>{mine?.step === n && <><Icon n="home" size={16} /><span class="sr">{w('here')}. </span></>}<b>{w(`h${n}`)}</b></button>)}</div>}
    strip={<div class="show-tiles" role="radiogroup" aria-label={w(`h${step}`)}>{list.filter(h => h.step === step).map(h => <HomeTile key={h.id} on={h.id === id} art={photo(h)} name={txt(h.name)} sub={area(h.district)} price={h.price ?? h.rent ? fmt.money(h.price ?? h.rent) : ''} tag={h.id === home ? live : p.properties.includes(h.mine) && tr('owned')} onPick={() => show(h)} />)}</div>} />;
}
function HomeTile({ on, art, name, sub, price, tag, onPick }: { on: boolean; art: string; name: string; sub: string; price: string; tag: preact.ComponentChildren; onPick: () => void }) {
  return <button ref={useInRow(on)} type="button" class="car-tile" role="radio" aria-checked={on} onClick={onPick}><span class="car-photo"><Pic src={art} /></span>{tag && <span class="tile-tag">{tag}</span>}<b dir="auto">{name}</b><small class="lf-area">{sub}</small>{price && <small>{price}</small>}</button>;
}

/** The real room behind a see-through area. A device that cannot show it gets the district. */
function RoomView({ home, art }: { home: HomeCard; art: string }) {
  const { api } = useUi(), [box, size] = useSize<HTMLDivElement>(), { w } = useLife(), real = hasWebGL() && Object.hasOwn(ROOM_SIZE, home.room);
  const [tour, setTour] = useState<HomeTour | null | undefined>(undefined);
  useEffect(() => {
    const r = box.current?.getBoundingClientRect();
    if (r?.width && real) api.room(home.room, (r.left + r.width / 2) / innerWidth, (r.top + r.height / 2) / innerHeight, home.mine || home.id, setTour);
  }, [real, home.room, home.mine || home.id, size.w, size.h]);
  useEffect(() => () => api.room(null), []);
  const photo = !real || tour === null;
  return <>{photo && <div class="show-back"><Pic src={art} eager /></div>}<div class="show-view" ref={box}>
    {!photo && <Orbit><p class="lf-turn">{w('turn')}</p></Orbit>}
    {tour && <TourButtons tour={tour} />}
  </div></>;
}

const tourWords = {
  en: { a: 'Overview', d: 'Reverse view', bed: 'Bed', pool: 'Pool', 'home-sit': 'Sit', 'home-stand': 'Stand', label: 'Room tour' },
  ar: { a: 'نظرة عامة', d: 'زاوية أخرى', bed: 'السرير', pool: 'المسبح', 'home-sit': 'اجلس', 'home-stand': 'قف', label: 'جولة في المنزل' },
  hi: { a: 'पूरा कमरा', d: 'दूसरा कोण', bed: 'बिस्तर', pool: 'पूल', 'home-sit': 'बैठें', 'home-stand': 'खड़े हों', label: 'घर की सैर' },
};

function TourButtons({ tour }: { tour: HomeTour }) {
  const { lang } = useUi(), t = tourWords[lang], [current, setView] = useState<HomeView>('a'), [pose, setPose] = useState<HomePose | null>(tour.pose);
  const next = pose === 'home-sit' ? 'home-stand' : 'home-sit';
  useEffect(() => { setPose(tour.pose); setView('a'); }, [tour]);
  return <div class="lf-tour" role="group" aria-label={t.label}>
    {tour.views.map(view => <button type="button" key={view} aria-pressed={view === current} onClick={() => {
      if (tour.choose(view)) setView(view);
    }}>{t[view]}</button>)}
    {pose && <button type="button" onClick={() => {
      if (tour.move(next)) { setPose(next); if (tour.choose('a')) setView('a'); }
    }}>{t[next]}</button>}
  </div>;
}
