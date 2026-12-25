import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { GameApi, Screen } from '../game/api';
import { Ctx, makeText, useInput, useStore, type UiCtx } from './ctx';
import { Hud } from './hud/Hud';
import { dict } from './i18n';
import { Orbit } from './Orbit';
import { Icon } from './icons';
import { Account, AccountGate } from './screens/Account';
import { ErrorScreen, Loading, Onboarding } from './screens/Start';
import { Menu } from './screens/Menu';
import { MapScreen } from './screens/MapScreen';
import { Missions, School } from './screens/Missions';
import { Garage, Property, Showroom } from './screens/Life';
import { Progress } from './screens/Progress';
import { Settings } from './screens/Settings';
import { Results } from './screens/Results';
import { Pause } from './screens/Pause';
import { Replay } from './screens/Replay';

/** Screens Back may return to. Anything else sends the player to the menu. */
const RETURNABLE = new Set<Screen>(['menu', 'map', 'missions', 'school', 'garage', 'showroom', 'property', 'progress', 'settings', 'paused', 'driving']);

/** Screens where the whole view turns the camera, except where a control is. */
const LOOK = new Set<Screen>(['driving', 'paused', 'replay']);

export function App({ api, root }: { api: GameApi; root: HTMLElement }) {
  const screen = useStore(api.screen), settings = useStore(api.settings), input = useInput(settings.input), [tab, setTab] = useState(''), [toast, setToast] = useState(''), trail = useRef<Screen[]>([]), [asked, setAsked] = useState(false), account = useStore(api.sync.state);
  const { lang } = settings;

  const t = trail.current;
  if (screen === 'menu') t.length = 0;
  if (t[t.length - 1] !== screen) { if (t[t.length - 2] === screen) t.pop(); else t.push(screen); }

  useEffect(() => {
    const d = dict(lang), h = document.documentElement; h.lang = lang; root.dir = d.dir; root.lang = lang;
    h.style.setProperty('--text-scale', String(settings.textScale));
    root.dataset.contrast = String(settings.highContrast); root.dataset.shapes = String(settings.colourblind); root.dataset.still = String(settings.reduceMotion); root.dataset.screen = screen; root.dataset.large = String(settings.textScale > 1.1);
  }, [settings, screen]);
  useEffect(() => { if (screen !== 'onboarding') setAsked(false); }, [screen]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(''), 3200); return () => clearTimeout(id); }, [toast]);

  const ui = useMemo<UiCtx>(() => ({
    api, settings, input, tab, ...makeText(lang, api), toast: setToast, watch: i => api.replay(i),
    open: (s, to = '') => { setTab(to); api.go(s); },
    back: () => { const prev = trail.current[trail.current.length - 2]; setTab(''); if (prev === 'driving') api.resume(); else api.go(prev && RETURNABLE.has(prev) ? prev : 'menu'); },
  }), [api, settings, input, tab]);

  const view = () => {
    switch (screen) {
      case 'loading': return <Loading />; case 'onboarding': return asked || account.mode === 'account' && account.save !== 'expired' ? <Onboarding /> : <Account onDone={played => { setAsked(true); if (played) api.go('menu'); }} onGuest={() => setAsked(true)} />; case 'menu': return <Menu />; case 'map': return <MapScreen />; case 'missions': return <Missions />; case 'school': return <School />;
      case 'garage': return <Garage />; case 'showroom': return <Showroom />; case 'property': return <Property />; case 'progress': return <Progress />; case 'settings': return <Settings />;
      case 'driving': return <Hud />; case 'paused': return <Pause />; case 'results': return <Results />; case 'replay': return <Replay />; case 'error': return <ErrorScreen />;
    }
  };
  return <Ctx.Provider value={ui}>
    {LOOK.has(screen) && <Orbit />}{view()}
    {screen === 'driving' && <div class="rotate" role="alert"><Icon n="phone" size={56} /><p>{ui.tr('rotate')}</p></div>}
    <div class="toast-slot" aria-live="polite">{toast && <div class="toast">{toast}</div>}</div>
    <AccountGate />
  </Ctx.Provider>;
}
