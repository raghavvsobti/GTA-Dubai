import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Clip } from '../../game/api';
import { useFrame, useSize, useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Btn, Seg } from '../parts';

/** A jump starts this many seconds before the mistake, and its text stays this long after it. */
const BEFORE = 6.1, AFTER = 4;
/** Marks closer than this many pixels share one button, so each stays easy to hit. */
const REACH = 50;
const SPEEDS = [1, 2, 4] as const;

/** Marks in time order, grouped so that no two buttons overlap. */
export function groupMarks(marks: number[], len: number, width: number): { at: number; ids: number[] }[] {
  const out: { at: number; ids: number[] }[] = [];
  for (const [i, at] of [...marks.entries()].filter(m => m[1] >= 0).sort((a, b) => a[1] - b[1])) { const g = out[out.length - 1]; if (g && (at - g.at) / Math.max(len, 1) * width < REACH) g.ids.push(i); else out.push({ at, ids: [i] }); }
  return out;
}

/** The whole drive on one bar. The scene plays above it. Time runs left to right in every language, as on other players. */
export function Replay() {
  const { api, tr, tx, fmt } = useUi(), clip = api.clip, r = useStore(api.result), list = r?.incidents ?? [], [box, size] = useSize<HTMLDivElement>(), bar = useRef<HTMLDivElement>(null), seen = useRef(''), picked = useRef(-1), drag = useRef<boolean | null>(null);
  const [now, setNow] = useState<Clip>({ ...clip });
  const order = useMemo(() => [...clip.marks.keys()].filter(i => clip.marks[i] >= 0).sort((a, b) => clip.marks[a] - clip.marks[b]), [r]), groups = useMemo(() => groupMarks(clip.marks, clip.len, size.w), [r, size.w]);
  const inside = (i: number) => clip.marks[i] >= 0 && clip.at >= clip.marks[i] - BEFORE && clip.at <= clip.marks[i] + AFTER;
  const active = picked.current >= 0 && inside(picked.current) ? picked.current : order.filter(inside).sort((a, b) => Math.abs(clip.marks[a] - clip.at) - Math.abs(clip.marks[b] - clip.at))[0] ?? -1, i = list[active];
  useFrame(() => {
    bar.current?.style.setProperty('--at', `${clip.len ? clip.at / clip.len * 100 : 0}%`);
    const key = [Math.floor(clip.at * 2), clip.playing, clip.speed, clip.loading].join(); if (key !== seen.current) { seen.current = key; setNow({ ...clip }); }
  });

  const jump = (n: number) => { picked.current = n; api.replay(n); }, by = (d: number) => api.replayTo({ at: clip.at + d }), toggle = () => api.replayTo({ playing: !clip.playing });
  // Going back skips the mistake on screen, unless it has just passed.
  const step = (d: 1 | -1) => { const head = clip.at + BEFORE, n = d > 0 ? order.find(x => clip.marks[x] > head + .2) : [...order].reverse().find(x => clip.marks[x] < head - 1); if (n !== undefined) jump(n); };
  useEffect(() => {
    const act: Record<string, () => void> = { ArrowLeft: () => by(-5), ArrowRight: () => by(5), Home: () => api.replayTo({ at: 0 }), End: () => api.replayTo({ at: clip.len }), KeyK: toggle, KeyN: () => step(1), KeyP: () => step(-1), KeyC: () => api.replayView(), Digit1: () => api.replayTo({ speed: 1 }), Digit2: () => api.replayTo({ speed: 2 }), Digit4: () => api.replayTo({ speed: 4 }) };
    const key = (e: KeyboardEvent) => { const f = e.code === 'Space' && !(document.activeElement instanceof HTMLButtonElement) ? toggle : act[e.code]; if (!f || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); f(); };
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true);
  }, [api, order]);

  const place = (e: PointerEvent) => { const b = bar.current!.getBoundingClientRect(); api.replayTo({ at: (e.clientX - b.left) / b.width * clip.len }); };
  const down = (e: PointerEvent & { currentTarget: HTMLElement }) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = clip.playing; api.replayTo({ playing: false }); place(e); };
  const up = () => { if (drag.current) api.replayTo({ playing: true }); drag.current = null; };
  const at = fmt.timer(now.at), len = fmt.timer(clip.len), name = (n: number) => tr('rp_mark', { n: n + 1, name: tx(list[n].title), t: fmt.timer(clip.marks[n]) });
  return <main class="replay" aria-label={tr('replay')}>
    <header><Icon n="film" /><b>{tr('replay')}</b>
      <div class="rp-now" aria-live="polite">{i ? <><span class="fault-n">{active + 1}</span><p><b>{tx(i.title)}</b> <span>{tx(i.fix)}</span></p></> : !order.length && <p>{tr('rp_clean')}</p>}</div>
      {now.loading && <span class="rp-wait" role="status">{tr('rp_wait')}</span>}</header>
    <footer>
      <div class={`rp-line ${groups.length ? 'rp-marked' : ''}`} dir="ltr" ref={box}>
        <div class="rp-bar" ref={bar} role="slider" tabIndex={0} aria-label={tr('rp_bar')} aria-valuemin={0} aria-valuemax={Math.round(clip.len)} aria-valuenow={Math.round(now.at)} aria-valuetext={tr('rp_time', { at, len })} onPointerDown={down} onPointerMove={e => { if (drag.current !== null) place(e); }} onPointerUp={up} onPointerCancel={up}><i /></div>
        {groups.map(g => { const on = g.ids.includes(active), next = g.ids[on ? (g.ids.indexOf(active) + 1) % g.ids.length : 0], a = g.ids[0] + 1, z = g.ids[g.ids.length - 1] + 1; return <button key={g.ids[0]} class="rp-mark" aria-current={on ? 'true' : undefined} style={{ left: `${g.at / clip.len * 100}%` }} aria-label={g.ids.map(name).join('. ')} title={name(next)} onClick={() => jump(next)}><b>{a === z ? a : `${Math.min(a, z)}–${Math.max(a, z)}`}</b></button>; })}
      </div>
      <div class="rp-keys">
        <div class="rp-move" dir="ltr"><button class="tool" aria-label={tr('rp_prev')} title={tr('rp_prev')} disabled={!order.length} onClick={() => step(-1)}><Icon n="prev" /></button><button class="tool rp-play" aria-label={tr(now.playing ? 'rp_pause' : 'rp_play')} title={tr(now.playing ? 'rp_pause' : 'rp_play')} onClick={toggle}><Icon n={now.playing ? 'pause' : 'play'} /></button><button class="tool" aria-label={tr('rp_next')} title={tr('rp_next')} disabled={!order.length} onClick={() => step(1)}><Icon n="next" /></button><span class="rp-time">{at} / {len}</span></div>
        <Seg label={tr('rp_speed')} value={now.speed} onPick={speed => api.replayTo({ speed })} items={SPEEDS.map(id => ({ id, label: `\u200e${id}×\u200e` }))} />
        <button class="tool" aria-label={tr('rp_view')} title={tr('rp_view')} onClick={() => api.replayView()}><Icon n="camera" /></button>
        <Btn look="go" data-back onClick={() => api.go(api.race.state.value.on ? 'driving' : 'results')}>{tr('r_exit')}</Btn>
      </div>
    </footer>
  </main>;
}
