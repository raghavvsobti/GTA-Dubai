/** Interface workbench. ?screen=map&lang=ar&tab=commutes&input=touch&text=1.2&contrast=1 */
import { render } from 'preact';
import type { InputKind, Lang, Screen } from '../../game/api';
import { mountUI } from '../index';
import { CarArt } from '../CarArt';
import { useStore } from '../ctx';
import { Cover } from '../Cover';
import { createMock } from './mock';
import { SPECS } from '../../core/vehicle';

const q = new URLSearchParams(location.search);
const api = await createMock((q.get('lang') ?? 'en') as Lang), screen = (q.get('screen') ?? 'menu') as Screen;
api.settings.patch({ ...(q.has('input') && { input: q.get('input') as InputKind }), textScale: Number(q.get('text') ?? 1), highContrast: q.has('contrast'), colourblind: q.has('shapes'), reduceMotion: q.has('still') });
api.screen.set(screen);
if (screen === 'driving') { api.drive(true); if (q.has('extra')) { api.hud.signal = { state: 'red', dist: 84 }; api.hud.objective = 'Change lanes three times'; } if (q.has('park')) api.hud.parking = { dist: 3.4, angle: 12, inside: false, hold: 0 }; }
// ?screen=driving&caper=cake&at=run|start|choice|over|offer|phone : the screen of a caper without the city
if (q.has('caper')) { const id = q.get('caper')!, at = q.get('at') ?? 'run', { caper } = await import('../../game/capers/list'), { VOICES } = await import('../../game/capers/voices'), i = { en: 0, ar: 1, hi: 2 }[(q.get('lang') ?? 'en') as 'en'] ?? 0, d = caper(id)!, V = VOICES.boss, S = api.capers.state as import('../../core/store').Store<import('../../game/capers/capers').CaperState>, none = { ...S.value };
  if (at === 'offer' || at === 'phone') S.set({ ...none, offer: { id, phone: at === 'phone' } }); else S.set({ ...none, id, ready: at === 'start', task: d.rule[i], goal: at === 'over' ? null : { name: d.at.place[i], dist: 870, turn: 40 }, meter: at === 'over' ? null : id === 'cake' ? { kind: 'cake', label: 'Cake', v: .72, layers: [.02, .06, .1, .14, .2] } : { kind: 'mood', label: d.name[i], v: .6 }, count: at === 'over' ? null : { n: 2, of: 5 }, clock: at === 'over' ? null : 24, call: at === 'run' ? { who: 'boss', name: V.name[i], hue: V.hue, text: d.hook[i], n: 1 } : null,
    choice: at === 'choice' ? { q: d.hook[i], list: [d.rule[i], d.bonus[i]], left: .7 } : null, over: at === 'over' ? { won: true, stars: 2, bonus: false, who: 'boss', line: d.hook[i], title: d.name[i], pay: 640, item: d.item.name[i], picture: q.get('pic'), best: 2 } : null }); }
/* the workbench has cars of its own: the choice of a car needs numbers for them */ for (const c of api.cars) (SPECS as Record<string, unknown>)[c.id] ??= SPECS.corolla;
const World = () => { const s = useStore(api.stand), car = s && api.cars.find(c => c.id === s.spec); return <><Cover />{s && car && <div style={{ position: 'fixed', left: `${s.cx * 100}%`, top: `${s.cy * 100}%`, width: 'min(46vw, 34rem)', transform: 'translate(-50%, -50%)' }}><CarArt category={car.category} colour={s.colour} /></div>}</>; };
render(<World />, document.getElementById('world')!);
if (q.has('story')) await (await import('./storyMock')).mountStory(document.getElementById('ui')!, api, q, document.getElementById('world')); else mountUI(document.getElementById('ui')!, api);
Object.assign(window, { mock: api, ready: true });
