import type { Store } from '../core/store';
import type { Screen } from '../game/api';

/** Arrow keys and gamepad move focus between menu items. The map keeps its own arrow keys. */
const FOCUSABLE = 'button:not(:disabled), input, textarea, a[href], [tabindex="0"]';
type Way = 'up' | 'down' | 'left' | 'right';

function move(page: HTMLElement, way: Way) {
  const root = top(page);
  const all = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(e => e.offsetParent && e.tagName !== 'CANVAS'), cur = document.activeElement as HTMLElement | null;
  if (!cur || !all.includes(cur)) { (root.querySelector<HTMLElement>('[data-first], .btn-go') ?? all[0])?.focus(); return; }
  if (way === 'left' || way === 'right') {
    // A row with one value takes the sideways keys itself, and so does a slider under the gamepad.
    if (!cur.dispatchEvent(new CustomEvent('dd-step', { bubbles: true, cancelable: true, detail: (way === 'right') === (getComputedStyle(cur).direction !== 'rtl') ? 1 : -1 }))) return;
    if (cur instanceof HTMLInputElement && cur.type === 'range') { if (way === 'right') cur.stepUp(); else cur.stepDown(); cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); return; }
  }
  const c = cur.getBoundingClientRect(), up = way === 'up' || way === 'down', back = way === 'up' || way === 'left', mid = (r: DOMRect) => up ? r.top + r.height / 2 : r.left + r.width / 2, side = (r: DOMRect) => up ? r.left + r.width / 2 : r.top + r.height / 2; let best: HTMLElement | null = null, score = Infinity;
  // First what lies fully on that side, the nearest edge wins. What only leans to that side comes after it.
  for (const e of all) {
    if (e === cur) continue; const r = e.getBoundingClientRect(), along = (mid(r) - mid(c)) * (back ? -1 : 1); if (along < 4) continue;
    const gap = way === 'up' ? c.top - r.bottom : way === 'down' ? r.top - c.bottom : way === 'left' ? c.left - r.right : r.left - c.right, across = up ? Math.max(0, r.left - c.right, c.left - r.right) : Math.max(0, r.top - c.bottom, c.top - r.bottom);
    const n = (gap < -8 ? 4000 + along : Math.max(0, gap)) + (across && 200 + across * 3) + Math.abs(side(r) - side(c)) * .15; if (n < score) { score = n; best = e; }
  }
  best?.focus(); best?.scrollIntoView({ block: 'nearest' });
}
/** A dialog on top of the screen keeps the focus. */
const top = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[aria-modal="true"]')].at(-1) ?? root;
const goBack = (root: HTMLElement) => top(root).querySelector<HTMLElement>('[data-back]')?.click();
const isText = (e: Element | null) => e instanceof HTMLTextAreaElement || (e instanceof HTMLInputElement && e.type !== 'checkbox');

/** While driving the game owns the keys. */
export function focusNavigation(root: HTMLElement, screen: Store<Screen>) {
  let before = screen.value; const active = () => before !== 'driving' && screen.value !== 'driving' || !!root.querySelector('.first, .race-end'); // the cards before the first drive, the list after a race
  window.addEventListener('keydown', () => { before = screen.value; root.dataset.keys = ''; }, true); window.addEventListener('pointerdown', () => { delete root.dataset.keys; }, true);
  window.addEventListener('keydown', e => {
    if (!active() || e.defaultPrevented) return;
    // The game may also answer Escape. Going back waits, and stops if the screen already changed.
    if (e.key === 'Escape') { const s = before; setTimeout(() => { if (screen.value === s) goBack(root); }); e.preventDefault(); return; }
    const way = e.key.startsWith('Arrow') ? e.key.slice(5).toLowerCase() as Way : null;
    if (way && !(isText(document.activeElement) && (way === 'left' || way === 'right'))) { move(root, way); e.preventDefault(); }
  });
  // With keys or a gamepad the mark is on the new screen at once: on what is chosen, else on the main button.
  const land = () => {
    if (screen.value === 'driving' || root.dataset.keys === undefined || document.activeElement && document.activeElement !== document.body) return; const box = top(root);
    (box.querySelector<HTMLElement>('[data-first], .word[data-on="true"], .show-strip :is([aria-pressed="true"], [aria-checked="true"]), .side-tabs [aria-selected="true"], .btn-go:not(:disabled)') ?? box.querySelector<HTMLElement>('[aria-pressed="true"]'))?.focus({ preventScroll: true });
  };
  screen.subscribe(() => { setTimeout(land, 60); }); /* a part of a screen can change too: the choice of a car in the race, the place after the car */ root.addEventListener('click', () => { setTimeout(land, 90); });
  let held = '', timer = 0, again = 0;
  const poll = () => {
    const p = navigator.getGamepads?.().find(Boolean); if (!p) { timer = 0; return; }
    timer = requestAnimationFrame(poll);
    const b = (i: number) => p.buttons[i]?.pressed, now = b(12) || p.axes[1] < -.6 ? 'up' : b(13) || p.axes[1] > .6 ? 'down' : b(14) || p.axes[0] < -.6 ? 'left' : b(15) || p.axes[0] > .6 ? 'right' : b(0) ? 'ok' : b(1) ? 'back' : '';
    /* a way that is held goes on, like on a console */ const t = performance.now(), more = now === held && now !== 'ok' && now !== 'back' && !!now && t > again; if (now === held && !more) return; again = t + (more ? 130 : 420); held = now; before = screen.value; if (!active() || !now) return; root.dataset.keys = '';
    if (now === 'ok') (document.activeElement as HTMLElement | null)?.click(); else if (now === 'back') { goBack(root); setTimeout(land, 90); } else move(root, now as Way);
  };
  addEventListener('gamepadconnected', () => { if (!timer) timer = requestAnimationFrame(poll); });
}
