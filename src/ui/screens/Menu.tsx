import { useEffect, useRef, useState } from 'preact/hooks';
import { circuitRow } from '../../game/play/track';
import { dailyId, dailyMission, dailyStreak, dubaiDay, newPlay } from '../../game/play/daily';
import type { Screen } from '../../game/api';
import { SaveMark } from './Account';
import { useStore, useUi } from '../ctx';
import type { Key } from '../i18n';
import { Icon, type IconName } from '../icons';
import { Stage } from '../Orbit';
import { Bi, Btn } from '../parts';
import { Hints } from '../play/Hints';
import { usePlay } from '../play/use';
import { StoryPlate } from '../story';

type To = Screen | 'free';
type Row = [key: Key | 'daily' | 't_day', ic: IconName, to: To, tab?: string];
const GROUPS = {
  drive: [['daily', 'clock', 'daily'], ['t_day', 'flag', 'track'], ['m_map', 'pin', 'map'], ['m_free', 'free', 'free'], ['m_missions', 'flag', 'missions'], ['m_commute', 'commute', 'missions', 'commutes'], ['m_school', 'school', 'school']],
  life: [['p_places', 'camera', 'places'], ['m_homes', 'home', 'property'], ['m_goout', 'star', 'out'], ['m_showroom', 'showroom', 'showroom'], ['m_progress', 'progress', 'progress']],
} satisfies Record<string, Row[]>;
type Group = keyof typeof GROUPS;
/** Closed until the licence comes. */
const LOCKED = new Set<string>(['daily', 't_day', 'm_map', 'p_places', 'm_free', 'm_missions', 'm_commute', 'm_school', 'm_showroom']);

/** Your car on a street of the city, a roadside sign with four directions, and one step that comes next. */
export function Menu() {
  const { api, tr, open, fmt } = useUi(), { w, both } = usePlay(), p = useStore(api.profile), v = useStore(api.story.view), told = !!v.state && !!v.beat, shut = !api.licensed(), own = p.cars[p.activeCar], car = own && api.cars.find(c => c.id === own.spec), [group, setGroup] = useState<Group | null>(null), [why, setWhy] = useState(''), sign = useRef<HTMLElement>(null), from = useRef<Group | null>(null), play = p.play ?? newPlay();
  // The keyboard and the gamepad start on the next step. After a change of the sign they start on its first line, or on the line you came from.
  useEffect(() => { const root = sign.current; if (!root) return; const e = group ? root.querySelector<HTMLElement>('.dest:not(.dest-back)') : from.current ? root.querySelector<HTMLElement>(`[data-group='${from.current}']`) : (root.closest('main')?.querySelector<HTMLElement>('.btn-go') ?? null); e?.focus({ preventScroll: true }); from.current = group; }, [group]);
  const go = (to: To, tab?: string) => to === 'free' ? void api.startFree() : open(to, tab), name = (k: Row[0]) => k === 'daily' || k === 't_day' ? <span class="bi"><span class="bi-a">{w(k)}</span><span class="bi-b" lang={both.lang} dir={both.dir}>{both.w(k)}</span></span> : <Bi k={k} />;
  const line = ([k, ic, to, tab]: Row) => { const no = shut && LOCKED.has(k); return <><button key={k} class="dest" aria-disabled={no} title={no ? tr('needs_licence') : undefined} onClick={() => no ? setWhy(k) : go(to, tab)}><Icon n={no ? 'lock' : ic} size={22} />{name(k)}{no && <span class="sr">{tr('needs_licence')}</span>}</button>{why === k && <p class="dest-why" role="status">{tr('needs_licence')}</p>}</>; };
  const top = (id: Group | 'garage' | 'settings', k: Key, ic: IconName) => { const sub = id === 'drive' || id === 'life'; return <button key={id} class="dest" data-group={id} aria-expanded={sub ? false : undefined} onClick={() => { setWhy(''); if (sub) setGroup(id); else open(id); }}><Icon n={ic} size={24} /><Bi k={k} />{sub && <Icon n="chevron" size={20} flip />}</button>; };
  return <main class="menu"><h1 class="sr">{tr('app')}. {w('menu')}</h1>
    {own && car ? <Stage car={car} colour={own.colour} cls="menu-view" /> : <div class="menu-view" />}
    <div class="menu-col">
      {told ? <StoryPlate view={v} onPlay={() => void api.story.play()} onPhone={() => api.go('phone')} /> : <UpNext />}
      <nav class="sign menu-sign" aria-label={group ? tr(group === 'drive' ? 'm_drive' : 'm_life') : w('menu')} ref={sign}>
        {group ? <><button class="dest dest-back" data-back onClick={() => { setWhy(''); setGroup(null); }}><Icon n="back" size={22} flip /><Bi k={group === 'drive' ? 'm_drive' : 'm_life'} /></button>{GROUPS[group].filter(r => r[2] !== 'track' || circuitRow(api.manifest?.raceways)).map(r => line(r as Row))}</> : <>{top('drive', 'm_drive', 'road')}{top('life', 'm_life', 'pin')}{top('garage', 'm_garage', 'garage')}{top('settings', 'm_settings', 'settings')}</>}
      </nav>
    </div>
    <section class="menu-who" aria-label={p.name}><b>{p.name}</b><span>{fmt.money(p.money)}</span><small>{tr('level', { n: p.level })}</small>{dailyStreak(play) > 1 && <small>{tr('m_streak', { n: dailyStreak(play) })}</small>}<SaveMark /></section>
    {own && car && <CarPlate id={own.spec} />}
    <Hints items={group ? ['move', 'ok', 'back'] : ['move', 'ok', 'turn']} />
  </main>;
}

/** What stands on the street: name and power. */
function CarPlate({ id }: { id: string }) {
  const { api, tr, tx, fmt } = useUi(), { w } = usePlay(), c = api.cars.find(q => q.id === id)!; return <section class="menu-car" aria-label={w('your_car')}><b>{tx(c.name)}</b><span>{tr('u_hp', { n: fmt.num(c.power) })}</span></section>;
}

/** One suggestion: the first lesson, then the drive of the day, the least familiar commute and an open mission. */
function UpNext() {
  const { api, tr, open, mission: words } = useUi(), { w } = usePlay(), p = useStore(api.profile), n = dubaiDay(), today = dailyMission(n);
  const lesson = api.lessons.find(l => !p.missionsDone[l.id]), commute = [...p.commutes].sort((a, b) => a.familiarity - b.familiarity)[0], mission = api.missions.find(m => !p.missionsDone[m.id] && m.level <= p.level && m.kind !== 'daily');
  const [title, text, go]: [string, string, () => void] = !p.history.length && lesson ? [tr('m_first'), words(lesson).title, () => open('school', lesson.id)] : !(dailyId(n) in (p.play?.best ?? {})) ? [w('daily'), words(today).title, () => open('daily')]
    : commute && commute.familiarity < 80 ? [tr('m_commute'), commute.name, () => void api.start({ mode: 'commute', commute: commute.id, from: commute.from, to: commute.to })] : mission ? [tr('m_missions'), words(mission).title, () => open('missions', mission.id)] : [tr('m_drive'), tr('m_free'), () => void api.startFree()];
  return <Btn look="go" class="menu-next" onClick={go}><small>{w('next')}</small><b>{title}</b><span>{text}</span></Btn>;
}
