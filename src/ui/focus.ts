import type { Store } from '../core/store';
import type { Screen } from '../game/api';

/** Arrow keys and gamepad move focus between menu items. The map keeps its own arrow keys. */
const FOCUSABLE = 'button:not(:disabled), input, textarea, a[href], [tabindex="0"]';
type Way = 'up' | 'down' | 'left' | 'right';

function move(page: HTMLElement, way: Way) {
  const root = top(page);
  const all = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(e => e.offsetParent && e.tagName !== 'CANVAS'), cur = document.activeElement as HTMLElement | null;
  if (!cur || !all.includes(cur)) { (root.querySelector<HTMLElement>('.btn-go') ?? all[0])?.focus(); return; }
  const c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2; let best: HTMLElement | null = null, score = Infinity;
  for (const e of all) {
    if (e === cur) continue; const r = e.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy;
    const along = way === 'up' ? -dy : way === 'down' ? dy : way === 'left' ? -dx : dx, across = way === 'up' || way === 'down' ? Math.max(0, r.left - c.right, c.left - r.right) : Math.max(0, r.top - c.bottom, c.top - r.bottom);
    if (along < 4) continue; const s = along + across * 3; if (s < score) { score = s; best = e; }
  }
  best?.focus(); best?.scrollIntoView({ block: 'nearest' });
}
/** A dialog on top of the screen keeps the focus. */
const top = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[aria-modal="true"]')].at(-1) ?? root;
const goBack = (root: HTMLElement) => top(root).querySelector<HTMLElement>('[data-back]')?.click();
const isText = (e: Element | null) => e instanceof HTMLTextAreaElement || (e instanceof HTMLInputElement && e.type !== 'checkbox');

/** While driving the game owns the keys. */
export function focusNavigation(root: HTMLElement, screen: Store<Screen>) {
  let before = screen.value; const active = () => before !== 'driving' && screen.value !== 'driving' || !!root.querySelector('.first'); // the cards before the first drive
  window.addEventListener('keydown', () => { before = screen.value; root.dataset.keys = ''; }, true); window.addEventListener('pointerdown', () => { delete root.dataset.keys; }, true);
  window.addEventListener('keydown', e => {
    if (!active() || e.defaultPrevented) return;
    // The game may also answer Escape. Going back waits, and stops if the screen already changed.
    if (e.key === 'Escape') { const s = before; setTimeout(() => { if (screen.value === s) goBack(root); }); e.preventDefault(); return; }
    const way = e.key.startsWith('Arrow') ? e.key.slice(5).toLowerCase() as Way : null;
    if (way && !(isText(document.activeElement) && (way === 'left' || way === 'right'))) { move(root, way); e.preventDefault(); }
  });
  let held = '', timer = 0;
  const poll = () => {
    const p = navigator.getGamepads?.().find(Boolean); if (!p) { timer = 0; return; }
    timer = requestAnimationFrame(poll);
    const b = (i: number) => p.buttons[i]?.pressed, now = b(12) || p.axes[1] < -.6 ? 'up' : b(13) || p.axes[1] > .6 ? 'down' : b(14) || p.axes[0] < -.6 ? 'left' : b(15) || p.axes[0] > .6 ? 'right' : b(0) ? 'ok' : b(1) ? 'back' : '';
    if (now === held) return; held = now; before = screen.value; if (!active() || !now) return; root.dataset.keys = '';
    if (now === 'ok') (document.activeElement as HTMLElement | null)?.click(); else if (now === 'back') goBack(root); else move(root, now as Way);
  };
  addEventListener('gamepadconnected', () => { if (!timer) timer = requestAnimationFrame(poll); });
}
