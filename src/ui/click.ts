import type { GameApi } from '../game/api';

/** A soft tick when a button of the interface is pressed. The main button has a second, higher tone. */
export function clickSound(root: HTMLElement, api: GameApi) {
  let c: AudioContext | null = null; const Ctx = window.AudioContext; if (!Ctx) return;
  // The reward: three soft tones upwards.
  addEventListener('dd-win', () => { const v = api.settings.value.volume; if (!c || c.state !== 'running' || v <= 0) return; const t = c.currentTime + .25; [523, 659, 784].forEach((f, i) => { const o = c!.createOscillator(), g = c!.createGain(), at = t + i * .11; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.09 * v, at + .012); g.gain.exponentialRampToValueAtTime(.0001, at + .5); o.connect(g).connect(c!.destination); o.start(at); o.stop(at + .55); }); });
  // The mark moves from one word to the next with keys or a gamepad: a short dry tick, much softer than the press.
  root.addEventListener('focusin', () => {
    const v = api.settings.value.volume; if (root.dataset.keys === undefined || v <= 0 || api.screen.value === 'driving') return;
    try { c ??= new Ctx(); if (c.state === 'suspended') void c.resume().catch(() => {}); const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(1180, t); o.frequency.exponentialRampToValueAtTime(760, t + .02); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.028 * v, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + .04); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .05); } catch { /* no sound on this device */ }
  });
  root.addEventListener('click', e => {
    const b = (e.target as Element | null)?.closest?.('button, summary, [role=switch]'), v = api.settings.value.volume; if (!b || b.getAttribute('aria-disabled') === 'true' || v <= 0 || api.screen.value === 'driving') return;
    try {
      c ??= new Ctx(); if (c.state === 'suspended') void c.resume().catch(() => {}); // refused before the first press, or the page closes
      const t = c.currentTime;
      (b.classList.contains('btn-go') ? [520, 780] : [430]).forEach((f, i) => { const o = c!.createOscillator(), g = c!.createGain(), at = t + i * .055; o.type = 'sine'; o.frequency.setValueAtTime(f * 1.25, at); o.frequency.exponentialRampToValueAtTime(f, at + .03); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.07 * v, at + .004); g.gain.exponentialRampToValueAtTime(.0001, at + .09); o.connect(g).connect(c!.destination); o.start(at); o.stop(at + .1); });
    } catch { /* no sound on this device */ }
  });
}
