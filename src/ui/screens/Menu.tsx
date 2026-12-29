import { useEffect, useRef, useState } from 'preact/hooks';
import { circuitRow, lapText } from '../../game/play/track';
import { dailyId, dailyMission, dailyStreak, dubaiDay, newPlay } from '../../game/play/daily';
import type { Mission } from '../../game/api';
import { gw } from '../../game/gang/text';
import { rw } from '../../game/race/words';
import { SaveMark } from './Account';
import { ART, usePhotos } from '../art';
import { useStore, useUi } from '../ctx';
import { Icon, type IconName } from '../icons';
import { Stage } from '../Orbit';
import { RoadTiles } from '../map/tiles';
import { Behind } from '../parts';
import { Hints } from '../play/Hints';
import { usePlay } from '../play/use';
import { Status } from '../Status';
import { StoryNext } from '../story';
import { shiftWord } from '../shifts';
import { Words, type WordItem } from '../Words';

/** The car of a friend stands on the street until you own one. */
const LENT = { spec: 'corolla', colour: '#d9dadb' };

type Group = 'drive' | 'life' | 'shifts';
type Entry = WordItem & { art: string };
/** One line of the second level: a word with a small sign. */
interface More { id: string; ic: IconName; title: string; sub?: string; lock?: string; go(): void }

/** Your car on a street of the city. Three big words, and one line for everything else. */
export function Menu() {
  const { api, tr, tx, open, fmt, lang, toast, mission: words } = useUi(), { w } = usePlay(), near = usePhotos(), p = useStore(api.profile), v = useStore(api.story.view), sync = useStore(api.sync.state), told = !!v.state && !!v.beat, shut = api.licensed() ? undefined : tr('needs_licence'), own = p.cars[p.activeCar] ?? p.cars[0], shown = own ?? LENT, car = api.cars.find(c => c.id === shown.spec), play = p.play ?? newPlay(), today = dailyMission(), streak = dailyStreak(play), best = play.best[dailyId(dubaiDay())], up = useUpNext();
  // The small map of the drive needs an index of all roads. The menu has time for it.
  useEffect(() => { if (api.graph) RoadTiles.of(api.graph).warm(); }, [api.graph]);
  const [group, setGroup] = useState<Group | null>(null), [at, setAt] = useState(''), from = useRef<Group | null>(null), line = useRef<HTMLElement>(null);
  // Back from a group the keys stand on the word that opened it.
  useEffect(() => { if (!group && from.current) line.current?.querySelector<HTMLElement>(`[data-id='${from.current}']`)?.focus({ preventScroll: true }); from.current = group; }, [group]);
  const of = (l: Mission[]) => w('m_done', { n: fmt.num(l.filter(m => p.missionsDone[m.id]).length), of: fmt.num(l.length) }), jobs = api.missions.filter(m => m.kind !== 'daily' && m.kind !== 'lesson'), seen = p.discovered.filter(k => k.startsWith('sight:')).length;
  const GROUPS: Record<Group, () => Entry[]> = {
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
  const name = (g: Group) => g === 'shifts' ? shiftWord('menu', lang) : g === 'drive' ? w('m_school_all') : tr('m_life');
  // The open city is the heart of the game, the story of the newcomer the second pillar.
  const main: WordItem[] = [
    { id: 'explore', title: w('x_go'), sub: w('x_sub'), go: () => open('explore') },
    told ? { id: 'go', title: w('o_story'), sub: <StoryNext view={v} />, go: () => void api.story.play() } : { id: 'go', title: tr('r_continue'), sub: <span dir="auto">{up.title}</span>, go: up.go },
    { id: 'race', title: rw('title', lang), sub: rw('sub', lang), go: () => open('race') },
    { id: 'gang', title: gw('title', lang), sub: gw('sub', lang), go: () => open('gang') },
    { id: 'garage', title: tr('m_garage'), sub: own && car ? tx(car.name) : undefined, go: () => open('garage') }];
  const more: More[] = [
    { id: 'places', ic: 'camera', title: tr('p_places'), sub: w('m_seen', { n: fmt.num(seen), of: fmt.num(api.sights.total) }), go: () => open('places') }, { id: 'map', ic: 'pin', title: tr('map'), go: () => open('map') },
    { id: 'shifts', ic: 'suitcase', title: name('shifts'), lock: shut, go: () => setGroup('shifts') }, { id: 'life', ic: 'home', title: tr('m_life'), go: () => setGroup('life') }, { id: 'drive', ic: 'school', title: name('drive'), lock: shut, go: () => setGroup('drive') }];
  const inside = group && GROUPS[group](), art = inside?.find(i => i.id === at)?.art ?? inside?.[0]?.art;
  return <main class={`menu ${group ? 'menu-in' : ''}`}><h1 class="sr">{tr('app')}. {w('menu')}</h1>
    {car ? <Stage car={car} colour={shown.colour} cls="menu-view" /> : <div class="menu-view" />}
    {art && <Behind src={art} />}
    <header class="menu-top"><b class="menu-app" aria-hidden="true">{tr('app')}</b>
      <Status />{/* only a problem with the saved game asks for attention */ sync.save === 'expired' && <button type="button" class="tool menu-tool" aria-label={`${tr('m_settings')}, ${p.name}`} onClick={() => open('settings', 'account')}><SaveMark /></button>}
      {v.state && <button type="button" class="tool menu-tool" aria-label={v.state.unread.length ? `${tr('m_phone')}. ${fmt.num(v.state.unread.length)}` : tr('m_phone')} onClick={() => api.go('phone')}><Icon n="phone" />{v.state.unread.length > 0 && <em aria-hidden="true">{fmt.num(v.state.unread.length)}</em>}</button>}
      <button type="button" class="tool menu-tool menu-set" aria-label={tr('m_settings')} onClick={() => open('settings')}><Icon n="settings" /></button></header>
    {inside ? <div class="menu-main" key={group}><button type="button" class="menu-back" data-back onClick={() => setGroup(null)}><Icon n="back" size={28} flip /><b>{name(group)}</b></button><Words items={inside} label={name(group)} onAt={setAt} cls="words-in" /></div>
      : <div class="menu-main" key="top"><Words items={main} label={w('menu')} /></div>}
    {!group && <nav class="menu-more" aria-label={w('m_more')} ref={line}>{more.map(i => <button key={i.id} type="button" data-id={i.id} aria-disabled={i.lock ? true : undefined} title={i.lock} onClick={() => i.lock ? toast(i.lock) : i.go()}><Icon n={i.lock ? 'lock' : i.ic} size={22} /><b>{i.title}</b>{i.sub && !i.lock && <small>{i.sub}</small>}</button>)}</nav>}
    <Hints items={group ? ['move', 'ok', 'back'] : ['move', 'ok']} />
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
