import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { useStore, useUi } from '../ctx';
import { Btn } from '../parts';
import { Icon, ManeuverIcon } from '../icons';
import { usePlay } from './use';

/** Before the first drive: three short cards while the streets load. The car waits until the player has read or skipped them. */
export function FirstCards({ loading }: { loading: boolean }) {
  const { api, input, tr, settings, fmt } = useUi(), { w } = usePlay(), [n, setN] = useState(0), { pct } = useStore(api.loading), box = useRef<HTMLDivElement>(null), touch = input === 'touch' || input === 'tilt', pad = input === 'gamepad' || input === 'wheel';
  const key = (a: keyof typeof settings.keys) => <kbd>{(settings.keys[a]?.[0] ?? '').replace(/^Key|^Digit/, '')}</kbd>, line = (l: string, k: ComponentChildren) => <li><span class="caps" dir="ltr">{k}</span><b>{l}</b></li>;
  useEffect(() => { box.current?.querySelector<HTMLElement>('.btn-go')?.focus({ preventScroll: true }); }, [n]);
  const cards: [string, string, ComponentChildren][] = [
    [w('c1'), w('c1_d'), <ul class="first-keys">{line(w('c_belt'), touch ? <Icon n="belt" /> : pad ? w('c_pad_belt') : key('seatbelt'))}{line(w('c_throttle'), touch ? <i class="first-pedal first-go" /> : pad ? w('c_pad_rt') : key('throttle'))}{line(w('c_brake'), touch ? <i class="first-pedal" /> : pad ? w('c_pad_lt') : key('brake'))}</ul>],
    [w('c2'), w('c2_d'), <ul class="first-keys">{line(w('c_steer'), touch ? <Icon n="wheel" /> : pad ? w('c_pad_ls') : <>{key('left')}{key('right')}</>)}{line(w('c_signal'), touch ? <><ManeuverIcon kind="left" size={28} /><ManeuverIcon kind="right" size={28} /></> : pad ? w('c_pad_b') : <>{key('indicatorLeft')}{key('indicatorRight')}</>)}{line(tr('gear_R'), touch ? <kbd>R</kbd> : pad ? <kbd>B</kbd> : key('gearR'))}</ul>],
    [w('c3'), w('c3_d'), <div class="first-signs" aria-hidden="true"><span class="sign"><ManeuverIcon kind="right" size={40} /><b>250 m</b></span><span class="first-limit">{fmt.num(40)}</span></div>],
  ];
  const done = () => api.cardsDone(), [title, text, art] = cards[n], last = n === cards.length - 1;
  return <div class="first" role="dialog" aria-modal="true" aria-labelledby="first-t" ref={box}><div class="first-card">
    <header><span>{w('c_first')}</span><span>{w('c_of', { n: fmt.num(n + 1), of: fmt.num(cards.length) })}</span></header>
    <div aria-live="polite"><h1 id="first-t">{title}</h1><p>{text}</p></div>{art}
    <footer><Btn look="quiet" data-back onClick={done}>{w('c_skip')}</Btn><Btn look="go" onClick={() => last ? done() : setN(n + 1)}>{w(last ? 'c_go' : 'c_next')}</Btn></footer>
    {loading && <p class="first-load"><span class="front-track"><i style={{ width: `${pct}%` }} /></span>{w('c_loading')}</p>}
  </div></div>;
}
