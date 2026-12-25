import { useState } from 'preact/hooks';
import { SaveMark } from './Account';
import type { Key } from '../i18n';
import type { Screen } from '../../game/api';
import { useStore, useUi } from '../ctx';
import { Icon, type IconName } from '../icons';
import { Stage } from '../Orbit';
import { Bi, Btn } from '../parts';
import { StoryPlate } from '../story';

type Item = [key: Key, ic: IconName, screen: Screen | 'free', tab?: string];
const DRIVE: Item[] = [['m_map', 'pin', 'map'], ['p_places', 'camera', 'places'], ['m_free', 'free', 'free'], ['m_missions', 'flag', 'missions'], ['m_commute', 'commute', 'missions', 'commutes'], ['m_school', 'school', 'school']];
const LIFE: Item[] = [['m_garage', 'garage', 'garage'], ['m_showroom', 'showroom', 'showroom'], ['m_homes', 'home', 'property'], ['m_goout', 'star', 'out'], ['m_progress', 'progress', 'progress'], ['m_settings', 'settings', 'settings']];

/** Closed until the licence comes. */
const LOCKED = new Set<Key>(['m_map', 'p_places', 'm_free', 'm_missions', 'm_commute', 'm_school', 'm_showroom']);

/** The main menu is an overhead gantry: direction signs across the road the player is about to drive. */
export function Menu() {
  const { api, tr, open, fmt } = useUi(), p = useStore(api.profile), v = useStore(api.story.view), told = !!v.state && !!v.beat, shut = !api.licensed(), own = p.cars[p.activeCar], car = own && api.cars.find(c => c.id === own.spec), [why, setWhy] = useState<Key | null>(null);
  const panel = (title: Key, items: Item[]) => <nav class="sign hang gantry-sign" aria-label={tr(title)}>
    {items.map(([k, ic, to, tab]) => <><button key={k} class="dest" aria-disabled={shut && LOCKED.has(k)} title={shut && LOCKED.has(k) ? tr('needs_licence') : undefined} onClick={() => shut && LOCKED.has(k) ? setWhy(k) : to === 'free' ? void api.startFree() : open(to, tab)}><Icon n={shut && LOCKED.has(k) ? 'lock' : ic} size={22} /><Bi k={k} />{shut && LOCKED.has(k) && <span class="sr">{tr('needs_licence')}</span>}</button>{why === k && <p class="dest-why" role="status">{tr('needs_licence')}</p>}</>)}
  </nav>;
  return <main class="gantry"><div class="gantry-beam" aria-hidden="true" />
    <div class="gantry-signs">
      {panel('m_drive', DRIVE)}{panel('m_life', LIFE)}
      <section class="hang plate" aria-label={tr('app')}>
        <h1><Bi k="app" /></h1>
        <div class="plate-who"><b>{p.name}</b><span>{fmt.money(p.money)}</span></div>
        <SaveMark />
        <div class="plate-level"><span>{tr('level', { n: p.level })}</span><span>{tr('u_xp', { n: fmt.num(p.xp) })}</span>{p.streak.days > 1 && <span>{tr('m_streak', { n: p.streak.days })}</span>}</div>
        {!told && <UpNext />}
      </section>
      <StoryPlate view={v} onPlay={() => void api.story.play()} onPhone={() => api.go('phone')} />
    </div>
    {own && car && <Stage car={car} colour={own.colour} cls="gantry-view" />}
  </main>;
}

/** One suggestion: the first lesson, then the least familiar commute, then an open mission. */
function UpNext() {
  const { api, tr, open, mission: words } = useUi(), p = useStore(api.profile);
  const lesson = api.lessons.find(l => !p.missionsDone[l.id]), commute = [...p.commutes].sort((a, b) => a.familiarity - b.familiarity)[0], mission = api.missions.find(m => !p.missionsDone[m.id] && m.level <= p.level);
  const [text, go] = !p.history.length && lesson ? [tr('m_first'), () => open('school', lesson.id)] : commute && commute.familiarity < 80 ? [tr('m_next_commute', { name: commute.name }), () => void api.start({ mode: 'commute', commute: commute.id, from: commute.from, to: commute.to })]
    : mission ? [tr('m_next_mission', { name: words(mission).title }), () => open('missions', mission.id)] : [tr('m_free'), () => void api.startFree()];
  return <Btn look="go" class="up-next" onClick={go}><small>{tr('m_up_next')}</small>{text}</Btn>;
}
