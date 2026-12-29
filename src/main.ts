import { Game, query } from './game/game';
import { mountUI } from './ui';
import { bePatient } from './core/patient';
bePatient();

// The first screen is drawn once, with its own fonts: a font that comes later changes the width of every word and moves the buttons. The page asks for them in index.html. A slow line waits 0.4 s for them at most.
const face = (f: string, t: string) => document.fonts?.load(`1rem ${f}`, t); await Promise.race([Promise.all([face("'Readex Pro Variable'", 'A\u0627'), face('Mukta', '\u0939'), face('Gantry', { ar: '\u0627', hi: '\u0939' }[navigator.language.slice(0, 2)] ?? 'A')]).catch(() => { /* the fonts of the device */ }), new Promise(f => setTimeout(f, 400))]);

const game = new Game(document.getElementById('view') as HTMLCanvasElement); mountUI(document.getElementById('ui')!, game);
// The tests and the packed apps read "onboarding" as "the game stands". The choice of a new player shows before that, so they learn of it when the city is there. ?early gives the game object at once.
const show = () => { if (query.has('debug') || query.has('test')) (window as any).game = game; }, boot = game.boot(); if (game.screen.value !== 'onboarding' || query.has('early')) show();
void boot.then(async () => { show(); const m = query.get('m'), f = query.get('free'); if (!m && !f) return; if (!game.profile.value.history.length && game.screen.value === 'onboarding') { game.createProfile('Driver'); game.cardsDone(); } if (m) await game.start({ mode: 'mission', mission: m }); else { const [x, y] = f!.split(',').map(Number); await game.startFree({ name: '', x, y, kind: 'point' }); } });
/* A new version was downloaded behind an open page. The page still shows the old one, whose files are gone from the store: load it again, on the first screen or the menu and never under a drive or a half written line. */
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
  let fresh = false; const typing = () => /^(input|textarea|select)$/i.test(document.activeElement?.tagName ?? ''), again = () => { if (fresh && !game.debug.drive && !typing() && (game.screen.value === 'menu' || game.screen.value === 'onboarding')) { fresh = false; location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', () => { fresh = true; again(); }); game.screen.subscribe(again); addEventListener('focusout', () => setTimeout(again, 300));
}
if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol.startsWith('http') && !(globalThis as any).DD_PACK) addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js').catch(e => console.warn('Offline mode is not available', e)); });
const told = () => { if ((globalThis as any).DD_PACK && (game.up || game.screen.value !== 'onboarding')) console.log('DD state', game.screen.value, game.error.value); }; game.screen.subscribe(told); void boot.then(told);
