import { useEffect, useRef, useState } from 'preact/hooks';
import { xpFor } from '../../game/content';
import { circuitRow, lapText } from '../../game/play/track';
import { dailyId, dailyMission, dailyStreak, dubaiDay, newPlay } from '../../game/play/daily';
import type { Mission } from '../../game/api';
import { SaveMark } from './Account';
import { ART, usePhotos } from '../art';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Stage } from '../Orbit';
import { Bar, Tile } from '../parts';
import { usePlay } from '../play/use';
import { NowCard, StoryPlate, useBeatArt } from '../story';
import { shiftWord } from '../shifts';

type Group = 'drive' | 'life' | 'shifts';
type Item = { id: string; art: string; title: string; sub?: string; tag?: string; /** needs the licence */ road?: boolean; go(): void };

/** Your car on a street of the city, the next step as one big card, and a row of pictures for everything else. */
export function Menu() {
  const { api, tr, tx, open, fmt, lang, mission: words } = useUi(), { w } = usePlay(), near = usePhotos(), look = useBeatArt(), p = useStore(api.profile), v = useStore(api.story.view), told = !!v.state && !!v.beat, shut = !api.licensed(), own = p.cars[p.activeCar], car = own && api.cars.find(c => c.id === own.spec), [group, setGroup] = useState<Group | null>(null), nav = useRef<HTMLElement>(null), from = useRef<Group | null>(null), play = p.play ?? newPlay(), today = dailyMission(), streak = dailyStreak(play), jobs = api.missions.filter(m => m.kind !== 'daily' && m.kind !== 'lesson'), seen = p.discovered.filter(k => k.startsWith('sight:')).length;
  // The keyboard and the gamepad start on the next step. In a group they start on its first picture, and after it on the group you came from.
  useEffect(() => { const root = nav.current; if (!root) return; const e = group ? root.querySelector<HTMLElement>('.tile') : from.current ? root.querySelector<HTMLElement>(`[data-group='${from.current}']`) : (root.closest('main')?.querySelector<HTMLElement>('.btn-go') ?? null); e?.focus({ preventScroll: true }); from.current = group; }, [group]);
  const of = (l: Mission[]) => w('m_done', { n: fmt.num(l.filter(m => p.missionsDone[m.id]).length), of: fmt.num(l.length) }), best = play.best[dailyId(dubaiDay())];
  const GROUPS: Record<Group, Item[]> = {
    // Paid short shifts, offered between the parts of the story once the licence is there.
    shifts: api.missions.filter(m => m.rates).map(m => ({ id: m.id, art: near(m.to, ART.drive), title: words(m).title, sub: fmt.money(m.reward), road: true, go: () => open('missions', m.id) })),
    drive: [
      { id: 'missions', art: ART.missions, title: tr('m_missions'), sub: of(jobs), road: true, go: () => open('missions') }, { id: 'map', art: ART.map, title: tr('m_map'), road: true, go: () => open('map') },
      { id: 'commutes', art: ART.commute, title: tr('m_commute'), road: true, go: () => open('missions', 'commutes') }, { id: 'school', art: ART.school, title: tr('m_school'), sub: of(api.lessons), road: true, go: () => open('school') }],
    life: [
      { id: 'places', art: ART.places, title: tr('p_places'), sub: w('m_seen', { n: fmt.num(seen), of: fmt.num(api.sights.total) }), road: true, go: () => open('places') }, { id: 'homes', art: ART.homes, title: tr('m_homes'), go: () => open('property') }, { id: 'out', art: ART.out, title: tr('m_goout'), go: () => open('out') },
      { id: 'showroom', art: ART.showroom, title: tr('m_showroom'), road: true, go: () => open('showroom') }, { id: 'progress', art: ART.progress, title: tr('m_progress'), sub: tr('level', { n: fmt.num(p.level) }), go: () => open('progress') }],
  };
  // The big card offers the drive of the day already when it is still open and no story waits.
  // Before the licence the open ones come first and one closed tile stands for all driving.
  const drive: Item = { id: 'drive', art: ART.drive, title: tr('m_drive'), sub: w('drive_d'), road: true, go: () => setGroup('drive') }, top: Item[] = [
    ...(shut ? [] : [drive, { id: 'shifts', art: ART.commute, title: shiftWord('menu', lang), sub: shiftWord('menu_d', lang), road: true, go: () => setGroup('shifts') }]),
    ...(v.state && !told ? [{ id: 'story', art: ART.story, title: tr('m_story'), sub: `${fmt.num(Math.round(v.progress * 100))}%`, go: () => api.go('phone') }] : []),
    ...(shut || !told && p.history.length && best === undefined ? [] : [{ id: 'daily', art: near(today.to, ART.daily), title: w('daily'), sub: words(today).title, tag: best !== undefined ? fmt.num(best) : streak > 1 ? tr('m_streak', { n: fmt.num(streak) }) : undefined, road: true, go: () => open('daily') }]),
    ...(!shut && circuitRow(api.manifest?.raceways) ? [{ id: 'track', art: ART.track, title: w('t_day'), sub: play.lap ? `${w('t_best')} ${lapText(play.lap.time)}` : w('t_where'), road: true, go: () => open('track') }] : []),
    { id: 'garage', art: ART.garage, title: tr('m_garage'), sub: car ? tx(car.name) : undefined, go: () => open('garage') },
    { id: 'life', art: ART.life, title: tr('m_life'), sub: w('life_d'), go: () => setGroup('life') },
    ...(shut ? [drive] : []),
  ];
  const groupName = (g: Group) => g === 'shifts' ? shiftWord('menu', lang) : tr(g === 'drive' ? 'm_drive' : 'm_life');
  const items = group ? GROUPS[group] : top, xp = xpFor(p.level), more = xpFor(p.level + 1) - xp;
  return <main class={`menu ${group ? 'menu-in' : ''}`}><h1 class="sr">{tr('app')}. {w('menu')}</h1>
    {own && car ? <Stage car={car} colour={own.colour} cls="menu-view" /> : <div class="menu-view" />}
    <header class="menu-top"><b class="menu-app" aria-hidden="true">{tr('app')}</b>
      <button type="button" class="menu-who" onClick={() => open('settings', 'account')}><span class="menu-name"><b dir="auto">{p.name}</b><span class="menu-xp"><small>{tr('level', { n: fmt.num(p.level) })}</small><Bar value={Math.max(0, Math.min(100, (p.xp - xp) / more * 100))} /></span></span><b>{fmt.money(p.money)}</b><SaveMark /></button>
      <button type="button" class="tool menu-set" aria-label={tr('m_settings')} onClick={() => open('settings')}><Icon n="settings" /></button></header>
    <div class="menu-now">{told ? <StoryPlate view={v} {...look(v.beat)} onPlay={() => void api.story.play()} onPhone={() => api.go('phone')} /> : <UpNext />}<div class="menu-out"><Tile class="menu-free" eager art={ART.explore} title={w('x_go')} sub={w('x_sub')} onClick={() => void api.explore()} /><button type="button" class="tool menu-choose" aria-label={w('x_choose')} title={w('x_choose')} onClick={() => open('explore')}><Icon n="settings" size={22} /></button></div></div>
    <nav class="menu-nav" aria-label={group ? groupName(group) : w('menu')} ref={nav}>
      {group && <button type="button" class="menu-back" data-back onClick={() => setGroup(null)}><Icon n="back" size={22} flip /><b>{groupName(group)}</b></button>}
      <div class="tiles menu-tiles" key={group ?? ''}>{items.map(i => <Tile key={i.id} data-group={i.id} eager art={i.art} title={i.title} sub={i.sub} tag={i.tag} lock={i.road && shut ? tr('needs_licence') : undefined} onClick={i.go} />)}</div>
    </nav>
  </main>;
}

/** One suggestion: the first lesson, then the drive of the day, the least familiar commute and an open mission. */
function UpNext() {
  const { api, tr, open, mission: words } = useUi(), { w } = usePlay(), near = usePhotos(), p = useStore(api.profile), n = dubaiDay(), today = dailyMission(n);
  const lesson = api.lessons.find(l => !p.missionsDone[l.id]), commute = [...p.commutes].sort((a, b) => a.familiarity - b.familiarity)[0], mission = api.missions.find(m => !p.missionsDone[m.id] && m.level <= p.level && m.kind !== 'daily');
  const [kicker, title, art, go]: [string, string, string, () => void] = !p.history.length && lesson ? [tr('m_first'), words(lesson).title, near(lesson.to), () => open('school', lesson.id)] : !(dailyId(n) in (p.play?.best ?? {})) ? [w('daily'), words(today).title, near(today.to), () => open('daily')]
    : commute && commute.familiarity < 80 ? [tr('m_commute'), commute.name, near(commute.to), () => void api.start({ mode: 'commute', commute: commute.id, from: commute.from, to: commute.to })] : mission ? [tr('m_missions'), words(mission).title, near(mission.to), () => open('missions', mission.id)] : [tr('m_school'), tr('m_school'), ART.school, () => open('school')];
  return <NowCard label={w('next')} art={art} kicker={kicker} title={title}><div class="now-go"><button type="button" class="btn btn-go" onClick={go}><Icon n="play" size={20} /><span>{w('go')}</span></button></div></NowCard>;
}
