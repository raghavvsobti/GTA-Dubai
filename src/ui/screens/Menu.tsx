import '../css/home.css';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { circuitRow, lapText } from '../../game/play/track';
import { dailyId, dailyMission, dailyStreak, dubaiDay, newPlay } from '../../game/play/daily';
import type { Mission } from '../../game/api';
import { BIKE_CARS } from '../../game/fun/bikes';
import { ownLook } from '../paints';
import { lastMode } from '../../game/gang/save';
import { gw } from '../../game/gang/text';
import { rw } from '../../game/race/words';
import { SaveMark } from './Account';
import { ART, usePhotos } from '../art';
import { useStore, useUi } from '../ctx';
import { Icon, type IconName } from '../icons';
import { Stage } from '../Orbit';
import { RoadTiles } from '../map/tiles';
import { Behind, Btn, Pic } from '../parts';
import { begin, lastPlan } from '../explore/plan';
import { yw } from '../explore/words';
import { usePlan } from './Explore';
import { usePlay } from '../play/use';
import { Status } from '../Status';
import { say, w as storyWord } from '../story/words';
import { Face } from '../story/Face';
import { lookOf } from '../../game/look';
import { shiftWord } from '../shifts';
import { Words, type WordItem } from '../Words';

/** The car of a friend stands on the street until you own one. */
const LENT = { spec: 'corolla', colour: '#d9dadb' };

type Group = 'drive' | 'life' | 'shifts' | 'more';
type Entry = WordItem & { art: string };
/** One line of the second level: a word with a small sign. */
interface More { id: string; ic: IconName; title: string; sub?: string; lock?: string; go(): void }

/** One way to play: a picture, its name, one line. */
function Way({ id, art, title, sub, go, again }: { /** the last drive was here: this is the first button */ again?: string; id: string; art: string; title: string; sub?: string; go(): void }) {
  return <button type="button" class="home-way" data-id={id} data-first={again ? '' : undefined} onClick={go}><Pic src={art} eager /><span><b>{title}</b>{sub && <small dir="auto">{sub}</small>}{again && <span class="btn btn-go home-again"><Icon n="play" />{again}</span>}</span></button>;
}
/** Your name, the account and the settings, behind one small button. */
function Me({ onBack }: { onBack(): void }) {
  const { api, tr, open, lang } = useUi(), { w } = usePlay(), p = useStore(api.profile);
  return <section class="menu-main home-me"><button type="button" class="menu-back" data-back onClick={onBack}><Icon n="back" size={28} flip /><b>{yw('me', lang)}</b></button>
    <label><b>{w('o_name')}</b><input maxLength={24} autocomplete="nickname" placeholder={tr('ob_name_ph')} value={p.name} onChange={e => api.profile.patch({ name: e.currentTarget.value.trim(), updated: new Date().toISOString() })} /></label>
    <p><SaveMark /></p><div class="acts"><button type="button" class="btn btn-plain home-look" onClick={() => api.openLook()}><Face who="hero" look={lookOf(p)} size={2} /><span>{storyWord('hero_title', lang)}</span></button><Btn ic="user" onClick={() => open('settings', 'account')}>{yw('account', lang)}</Btn><Btn ic="star" onClick={() => open('progress')}>{tr('m_progress')}</Btn><Btn ic="settings" onClick={() => open('settings')}>{tr('m_settings')}</Btn></div></section>;
}

/** The terrace with your car. Explore Dubai is large and has the first button, Gangster mode stands beside it, Race and the story below, and one line holds everything else. */
export function Menu() {
  const { api, tr, tx, open, fmt, lang, toast, mission: words } = useUi(), { w } = usePlay(), near = usePhotos(), p = useStore(api.profile), v = useStore(api.story.view), sync = useStore(api.sync.state), told = !!v.state && !!v.beat, shut = api.licensed() ? undefined : tr('needs_licence'), own = p.cars[p.activeCar] ?? p.cars[0], shown = own ?? LENT, car = api.cars.find(c => c.id === shown.spec), play = p.play ?? newPlay(), today = dailyMission(), streak = dailyStreak(play), best = play.best[dailyId(dubaiDay())], up = useUpNext();
  // The small map of the drive needs an index of all roads. The menu has time for it.
  useEffect(() => { if (api.graph) RoadTiles.of(api.graph).warm(); }, [api.graph]);
  const was = useMemo(lastPlan, []), tell = usePlan(), show = tell(was), [me, setMe] = useState(false);
  /** The car of the last drive waits on the terrace. */ const stood = was.known ? [...api.cars, ...BIKE_CARS].find(c => c.id === was.car) ?? car : car, look = stood && stood !== car ? p.xpaint ?? p.cars.find(c => c.spec === stood.id)?.colour ?? ownLook(stood.id) : shown.colour;
  const [group, setGroup] = useState<Group | null>(null), [at, setAt] = useState(''), from = useRef<Group | null>(null), line = useRef<HTMLElement>(null);
  // Back from a group the keys stand on the word that opened it.
  useEffect(() => { if (!group && from.current) line.current?.querySelector<HTMLElement>(`[data-id='${from.current}']`)?.focus({ preventScroll: true }); from.current = group; }, [group]);
  const of = (l: Mission[]) => w('m_done', { n: fmt.num(l.filter(m => p.missionsDone[m.id]).length), of: fmt.num(l.length) }), jobs = api.missions.filter(m => m.kind !== 'daily' && m.kind !== 'lesson'), seen = p.discovered.filter(k => k.startsWith('sight:')).length;
  const GROUPS: Record<Exclude<Group, 'more'>, () => Entry[]> = {
    // Paid short shifts, offered between the parts of the story once the licence is there.
    shifts: () => api.missions.filter(m => m.rates).map(m => ({ id: m.id, art: near(m.to, ART.drive), title: words(m).title, sub: fmt.money(m.reward), go: () => open('missions', m.id) })),
    // Everything with rules and a score has this one place.
    drive: () => [
      { id: 'school', art: ART.school, title: tr('m_school'), sub: of(api.lessons), go: () => open('school') }, { id: 'missions', art: ART.missions, title: tr('m_missions'), sub: of(jobs), go: () => open('missions') },
      { id: 'daily', art: ART.daily, title: w('daily'), sub: best !== undefined ? fmt.num(best) : streak > 1 ? tr('m_streak', { n: fmt.num(streak) }) : words(today).title, go: () => open('daily') },
      ...(circuitRow(api.manifest?.raceways) ? [{ id: 'track', art: ART.track, title: w('t_day'), sub: play.lap ? lapText(play.lap.time) : undefined, go: () => open('track') }] : []),
      { id: 'commutes', art: ART.commute, title: tr('m_commute'), go: () => open('missions', 'commutes') }],
    life: () => [
      { id: 'homes', art: ART.homes, title: tr('m_homes'), go: () => open('property') }, { id: 'out', art: ART.out, title: tr('m_goout'), go: () => open('out') },
      { id: 'showroom', art: ART.showroom, title: tr('m_showroom'), lock: shut, go: () => open('showroom') }, { id: 'progress', art: ART.progress, title: tr('m_progress'), sub: tr('level', { n: fmt.num(p.level) }), go: () => open('progress') }],
  };
  const name = (g: Group) => g === 'more' ? yw('more', lang) : g === 'shifts' ? shiftWord('menu', lang) : g === 'drive' ? w('m_school_all') : tr('m_life');
  // The open city is the heart of the game, the story of the newcomer stands with the others.
  const next = v.beat && told ? say(v.beat.goal, lang, p.name) : up.title, crime = lastMode() === 'gang' && api.gang.save.adult;
  const more: More[] = [
    { id: 'garage', ic: 'garage', title: tr('m_garage'), sub: own && car ? tx(car.name) : undefined, go: () => open('garage') },
    { id: 'places', ic: 'camera', title: tr('p_places'), sub: w('m_seen', { n: fmt.num(seen), of: fmt.num(api.sights.total) }), go: () => open('places') }, { id: 'map', ic: 'pin', title: tr('map'), go: () => open('map') },
    { id: 'shifts', ic: 'suitcase', title: name('shifts'), lock: shut, go: () => setGroup('shifts') }, { id: 'life', ic: 'home', title: tr('m_life'), go: () => setGroup('life') }, { id: 'drive', ic: 'school', title: name('drive'), lock: shut, go: () => setGroup('drive') }];
  const SMALL: Record<string, string> = { garage: ART.garage, places: ART.places, map: ART.map, shifts: ART.drive, life: ART.homes, drive: ART.school };
  const inside = group && (group === 'more' ? more.map((i): Entry => ({ ...i, art: SMALL[i.id] })) : GROUPS[group]()), art = inside?.find(i => i.id === at)?.art ?? inside?.[0]?.art;
  return <main class={`menu ${group || me ? 'menu-in' : 'home'}`}><h1 class="sr">{tr('app')}. {w('menu')}</h1>
    {stood ? <Stage car={stood} colour={look} cls="menu-view" /> : <div class="menu-view" />}
    {art && <Behind src={art} />}
    <header class="menu-top"><b class="menu-app" aria-hidden="true">{tr('app')}</b>
      <Status />
      {v.state && <button type="button" class="tool menu-tool" aria-label={v.state.unread.length ? `${tr('m_phone')}. ${fmt.num(v.state.unread.length)}` : tr('m_phone')} onClick={() => api.go('phone')}><Icon n="phone" />{v.state.unread.length > 0 && <em aria-hidden="true">{fmt.num(v.state.unread.length)}</em>}</button>}
      <button type="button" class="tool menu-tool" aria-label={p.name ? `${yw('me', lang)}, ${p.name}` : yw('me', lang)} aria-expanded={me} onClick={() => { setGroup(null); setMe(!me); }}>{/* only a problem with the saved game asks for attention */ sync.save === 'expired' ? <SaveMark /> : <Icon n="user" />}</button></header>
    {inside ? <div class="menu-main" key={group}><button type="button" class="menu-back" data-back onClick={() => setGroup(null)}><Icon n="back" size={28} flip /><b>{name(group)}</b></button><Words items={inside} label={name(group)} onAt={setAt} cls="words-in" /></div>
      : me ? <Me onBack={() => setMe(false)} />
      : <section class="menu-main home-go"><h2>{w('x_go')}</h2>{was.known ? <p dir="auto">{fmt.list([show.title, ...show.facts!])}</p> : <p>{w('x_sub')}</p>}
        <div class="acts">{was.known ? <>{!crime && <Btn look="go" ic="play" onClick={() => { api.ignite(was.car); begin(api, was, true, show); }}>{yw('again', lang)}</Btn>}<Btn onClick={() => open('explore')}>{yw('choose', lang)}</Btn></> : <Btn look={crime ? undefined : 'go'} ic="play" onClick={() => open('explore')}>{yw('car', lang)}</Btn>}</div></section>}
    {!group && !me && <nav class="home-ways" aria-label={w('menu')}><Way id="gang" art={ART.gang} title={gw('title', lang)} sub={gw('sub', lang)} again={crime ? yw('again', lang) : undefined} go={() => crime ? void api.gang.play() : open('gang')} /><Way id="race" art={lang === 'ar' ? ART.raceRtl : ART.race} title={rw('title', lang)} sub={rw('sub', lang)} go={() => open('race')} />
      <Way id="go" art={told ? lang === 'ar' ? ART.dayOneRtl : ART.dayOne : ART.school} title={told ? w('o_story') : name('drive')} sub={next} go={() => told ? void api.story.play() : up.go()} /></nav>}
    {!group && !me && <nav class="menu-more" aria-label={w('m_more')} ref={line}>{more.map(i => <button key={i.id} type="button" data-id={i.id} aria-disabled={i.lock ? true : undefined} title={i.lock} class={i.id === 'garage' ? 'home-keep' : undefined} onClick={() => i.lock ? toast(i.lock) : i.go()}><Icon n={i.lock ? 'lock' : i.ic} size={22} /><b>{i.title}</b>{i.sub && !i.lock && <small>{i.sub}</small>}</button>)}<button type="button" class="home-more" data-id="more" onClick={() => setGroup('more')}><Icon n="plus" size={22} /><b>{yw('more', lang)}</b></button></nav>}
  </main>;
}

/** One suggestion without a story: the first lesson, then the drive of the day, the least familiar commute and an open mission. */
function useUpNext(): { title: string; go(): void } {
  const { api, tr, open, mission: words } = useUi(), { w } = usePlay(), p = useStore(api.profile), n = dubaiDay(), lesson = api.lessons.find(l => !p.missionsDone[l.id]), commute = [...p.commutes].sort((a, b) => a.familiarity - b.familiarity)[0], mission = api.missions.find(m => !p.missionsDone[m.id] && m.level <= p.level && m.kind !== 'daily');
  if (!p.history.length && lesson) return { title: `${tr('m_first')}: ${words(lesson).title}`, go: () => open('school', lesson.id) };
  if (!(dailyId(n) in (p.play?.best ?? {}))) return { title: `${w('daily')}: ${words(dailyMission(n)).title}`, go: () => open('daily') };
  if (commute && commute.familiarity < 80) return { title: `${tr('m_commute')}: ${commute.name}`, go: () => void api.start({ mode: 'commute', commute: commute.id, from: commute.from, to: commute.to }) };
  return mission ? { title: words(mission).title, go: () => open('missions', mission.id) } : { title: tr('m_school'), go: () => open('school') };
}
