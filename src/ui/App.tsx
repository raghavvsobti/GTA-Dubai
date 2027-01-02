import { before, step } from './trail';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { GameApi, Screen } from '../game/api';
import { Ctx, makeText, useInput, useStore, type UiCtx } from './ctx';
import { useMouseLook } from './hud/mouse';
import { Shouts } from './hud/Shouts';
import { OnRoad } from './foot/FootHud';
import { KhalasBook, KhalasScreen } from './khalas/Khalas';
import { dict } from './i18n';
import { Orbit } from './Orbit';
import { photoOf } from './art';
import { Icon } from './icons';
import { Account, AccountGate } from './screens/Account';
import { hands } from '../game/device';
import { lookOf } from '../game/look';
import { LicenceMoment, Phone, StoryCard, StoryScene, TaskScene, WonStrip } from './story';
import { later } from './screens/Later';
import { ErrorScreen, Loading, Onboarding } from './screens/Start';
import { Download } from './screens/Download';
import { Daily } from './screens/Daily';
import { Track } from './screens/Track';
import { RaceSetupScreen } from './race/Setup';
import { RaceHud } from './race/RaceHud';
import { FirstCards } from './play/FirstCards';
import { Menu } from './screens/Menu';
import { MapScreen } from './screens/MapScreen';
import { Missions, School } from './screens/Missions';
import { Homes, MonthNote, Out } from './life';
import { Garage, Showroom } from './screens/Life';
import { Progress } from './screens/Progress';
import { Results } from './screens/Results';
import { Pause } from './screens/Pause';
import { Replay } from './screens/Replay';
import { Sights } from './screens/Sights';
import { Explore } from './screens/Explore';
import { Book } from './fun/Book';
import { Gang } from './gang/Gang';
import { Capers } from './fun/Capers';
import { Cheats } from './cheats/Cheats';
import { CheatLine } from './cheats/CheatLine';

/** The test and its bank of questions, about 90 kB that the first choice does not need. */
const Theory = later(() => import('./screens/Theory').then(m => m.Theory));
/** Opened now and then: the settings and the figure of the player. */
const Settings = later(() => import('./screens/Settings').then(m => m.Settings)), CreateHero = later(() => import('./story/Hero').then(m => m.CreateHero));

/** Screens Back may return to. Anything else sends the player to the menu. */
const RETURNABLE = new Set<Screen>(['menu', 'daily', 'track', 'race', 'gang', 'map', 'missions', 'school', 'places', 'garage', 'showroom', 'property', 'out', 'progress', 'settings', 'paused', 'driving']);

/** Screens where the whole view turns the camera, except where a control is. */
const LOOK = new Set<Screen>(['driving', 'paused', 'replay']);

export function App({ api, root }: { api: GameApi; root: HTMLElement }) {
  const screen = useStore(api.screen), settings = useStore(api.settings), [input, device] = useInput(settings.input), hold = hands(input), [tab, setTab] = useState(''), [toast, setToast] = useState(''), trail = useRef<Screen[]>([]), [asked, setAsked] = useState(false), account = useStore(api.sync.state), v = useStore(api.story.view), name = api.profile.value.name, note = useStore(api.life.state).note, s = api.story, begun = useRef(false), still = useStore(api.backdrop);
  // The cards before the first drive. A story has an instructor for that.
  const ending = useStore(api.khalas.view).phase; useStore(api.profile); if (screen !== 'loading' && screen !== 'download') begun.current = true; const cards = begun.current && (screen === 'loading' || screen === 'driving') && api.cardsDue();
  const { lang } = settings;

  step(trail.current, screen);

  useEffect(() => {
    const d = dict(lang), h = document.documentElement; h.lang = lang; root.dir = d.dir; root.lang = lang;
    h.style.setProperty('--text-scale', String(settings.textScale));
    root.dataset.contrast = String(settings.highContrast); root.dataset.shapes = String(settings.colourblind); root.dataset.still = String(settings.reduceMotion); root.dataset.screen = screen; root.dataset.touch = String(hold === 'touch'); root.dataset.device = device.finger ? 'hand' : 'desk'; root.dataset.large = String(settings.textScale > 1.1);
  }, [settings, screen, input, device]);
  useEffect(() => { if (screen !== 'onboarding') setAsked(false); if (screen !== 'onboarding' && screen !== 'loading' && screen !== 'download') for (const l of [Settings, CreateHero, Theory]) l.early(); }, [screen]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(''), 3200); return () => clearTimeout(id); }, [toast]);

  // The day the licence comes. Only a step of the story shows it, not a login or another save.
  const licence = v.state?.licence, was = useRef(licence), [won, setWon] = useState(false), id = useStore(api.profile).id, who = useRef(id);
  useEffect(() => { if (who.current === id && was.current === 'learner' && licence === 'full') setWon(true); was.current = licence; who.current = id; }, [licence, id]);

  // The drive screen asks for the sticker book.
  useEffect(() => { const book = () => { setTab('book'); api.go('explore'); }; const ends = () => { setTab('khalas'); api.go('explore'); }; addEventListener('dd-book', book); addEventListener('dd-khalas', ends); return () => { removeEventListener('dd-book', book); removeEventListener('dd-khalas', ends); }; }, [api]);

  const ui = useMemo<UiCtx>(() => ({
    api, settings, input, hands: hold, device, tab, ...makeText(lang, api), toast: setToast, watch: i => api.replay(i),
    open: (s, to = '') => { setTab(to); api.go(s); },
    back: () => { const prev = before(trail.current); setTab(''); if (prev === 'driving') api.resume(); else api.go(prev && RETURNABLE.has(prev) ? prev : 'menu'); },
  }), [api, settings, input, device, tab]);

  const came = before(trail.current), view = () => {
    switch (screen) {
      case 'download': return <Download />; case 'loading': return <Loading cards={cards} />; case 'onboarding': return asked || account.mode === 'account' && account.save !== 'expired' ? <Onboarding /> : <Account onDone={played => { setAsked(true); if (played) api.go('menu'); }} onGuest={() => setAsked(true)} />; case 'menu': return <Menu />; case 'daily': return <Daily />; case 'track': return <Track />; case 'race': return <RaceSetupScreen />; case 'gang': return <Gang />; case 'map': return <MapScreen />; case 'missions': return <Missions />; case 'school': return <School />;
      case 'places': return <Sights sights={api.sights} />; case 'garage': return <Garage />; case 'showroom': return <Showroom />; case 'property': return <Homes />; case 'out': return <Out />; case 'explore': return tab === 'khalas' ? <KhalasBook /> : tab === 'book' ? <Book /> : tab === 'capers' ? <Capers /> : tab === 'cheats' ? <Cheats /> : <Explore />; case 'progress': return <Progress />; case 'settings': return <Settings />;
      case 'scene': return v.beat?.t === 'task' ? <TaskScene view={v} name={name} onAct={x => s.act(x)} onNext={() => s.next()} onSkipScene={() => s.skipTalk()} /> : <StoryScene view={v} name={name} onNext={() => s.next()} onSkipScene={() => s.skipTalk()} />; case 'card': return v.beat?.t === 'card' ? <StoryCard beat={v.beat} onNext={() => s.next()} /> : null;
      case 'phone': return <Phone view={v} script={s.script} name={name} onPlay={() => void s.play()} onNext={() => s.next()} onChoose={o => s.choose(o)} onRead={b => s.read(b)} onAnswer={() => s.answer()} onHangUp={() => s.hangUp()} onSkip={() => s.skipTalk()} onClose={() => api.go('menu')} />;
      case 'create': { /* from the menu or the settings it goes back there, after the look ahead of the story it leads on */ const own = came === 'menu' || came === 'settings'; return <CreateHero look={lookOf(api.profile.value)} name={name} onChange={l => api.setLook(l)} onBack={own ? ui.back : undefined} onDone={() => { if (own) ui.back(); else if (Object.keys(v.state?.done ?? {}).length > 1) api.go('menu'); else void s.play(); }} onFree={f => api.frameHero(f)} />; }
      case 'theory': return v.beat?.t === 'theory' ? <Theory key={v.beat.id} kind={v.beat.kind} onDone={(score, passed) => { s.theory(score, passed); }} onBack={() => api.go('menu')} /> : null;
      case 'driving': return ending === 'off' || ending === 'back' ? <><Shouts /><OnRoad /><RaceHud />{ending === 'back' && <KhalasScreen />}</> : <KhalasScreen />; case 'paused': return <Pause />; case 'results': return <Results />; case 'replay': return <Replay />; case 'error': return <ErrorScreen />;
    }
  };
  useMouseLook(screen === 'driving' && !cards && hold !== 'touch', api, ui.lang, ui.toast);
  return <Ctx.Provider value={ui}>
    {still !== null && (screen === 'scene' || screen === 'create') && <div class="st-still" aria-hidden="true">{still > 0 && <i style={{ backgroundImage: `url(${photoOf(still)})` }} />}</div>}
    {LOOK.has(screen) && <Orbit />}{view()}
    {screen === 'driving' && !cards && <CheatLine />}
    {cards && <FirstCards loading={screen === 'loading'} />}
    {screen === 'driving' && <div class="rotate" role="alert"><Icon n="phone" size={56} /><p>{ui.tr('rotate')}</p></div>}
    <div class="toast-slot" aria-live="polite">{toast && <div class="toast">{toast}</div>}</div>
    {!won && !cards && <WonStrip view={v} name={name} show={screen !== 'driving' && screen !== 'results' && screen !== 'error'} />}
    {won && <LicenceMoment name={name} look={v.state?.look} day={v.beat?.day} onDone={() => setWon(false)} />}
    {note && screen === 'menu' && !won && <MonthNote note={note} onClose={() => api.life.closeNote()} />}
    <AccountGate />
  </Ctx.Provider>;
}
