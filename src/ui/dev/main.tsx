/** Interface workbench. ?screen=map&lang=ar&tab=commutes&input=touch&text=1.2&contrast=1 */
import { render } from 'preact';
import type { InputKind, Lang, Screen } from '../../game/api';
import { mountUI } from '../index';
import { CarArt } from '../CarArt';
import { useStore } from '../ctx';
import { Cover } from '../Cover';
import { createMock } from './mock';

const q = new URLSearchParams(location.search);
const api = await createMock((q.get('lang') ?? 'en') as Lang), screen = (q.get('screen') ?? 'menu') as Screen;
api.settings.patch({ ...(q.has('input') && { input: q.get('input') as InputKind }), textScale: Number(q.get('text') ?? 1), highContrast: q.has('contrast'), colourblind: q.has('shapes'), reduceMotion: q.has('still') });
api.screen.set(screen);
if (screen === 'driving') { api.drive(true); if (q.has('extra')) { api.hud.signal = { state: 'red', dist: 84 }; api.hud.objective = 'Change lanes three times'; } if (q.has('park')) api.hud.parking = { dist: 3.4, angle: 12, inside: false, hold: 0 }; }
const World = () => { const s = useStore(api.stand), car = s && api.cars.find(c => c.id === s.spec); return <><Cover />{s && car && <div style={{ position: 'fixed', left: `${s.cx * 100}%`, top: `${s.cy * 100}%`, width: 'min(46vw, 34rem)', transform: 'translate(-50%, -50%)' }}><CarArt category={car.category} colour={s.colour} /></div>}</>; };
render(<World />, document.getElementById('world')!);
if (q.has('story')) await (await import('./storyMock')).mountStory(document.getElementById('ui')!, api, q, document.getElementById('world')); else mountUI(document.getElementById('ui')!, api);
Object.assign(window, { mock: api, ready: true });
