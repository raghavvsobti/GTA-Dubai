import { Game, query } from './game/game';
import { mountUI } from './ui';

// The first screen is drawn once, with its own fonts: a font that comes later changes the width of every word and moves the buttons. The page asks for them in index.html. A slow line waits 0.4 s for them at most.
const face = (f: string, t: string) => document.fonts?.load(`1rem ${f}`, t); await Promise.race([Promise.all([face("'Readex Pro Variable'", 'A\u0627'), face('Mukta', '\u0939')]).catch(() => { /* the fonts of the device */ }), new Promise(f => setTimeout(f, 400))]);

const game = new Game(document.getElementById('view') as HTMLCanvasElement); mountUI(document.getElementById('ui')!, game);
if (query.has('debug') || query.has('test')) (window as any).game = game;
void game.boot().then(async () => { const m = query.get('m'), f = query.get('free'); if (!m && !f) return; if (!game.profile.value.history.length && game.screen.value === 'onboarding') { game.createProfile('Driver'); game.cardsDone(); } if (m) await game.start({ mode: 'mission', mission: m }); else { const [x, y] = f!.split(',').map(Number); await game.startFree({ name: '', x, y, kind: 'point' }); } });
if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol.startsWith('http') && !(globalThis as any).DD_PACK) addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js').catch(e => console.warn('Offline mode is not available', e)); });
game.screen.subscribe(s => { if ((globalThis as any).DD_PACK) console.log('DD state', s, game.error.value); });
