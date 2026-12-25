import { useState } from 'preact/hooks';
import { arrowPath, TURN_NAMES } from './arrows';
import { cx } from './ui';

export function Arrow({ turns, size = 26 }: { turns: string[]; size?: number }) {
  const known = turns.filter(t => t in TURN_NAMES);
  return <svg class="arrow" width={size} height={size} viewBox="-1.15 -1.15 2.3 2.3" aria-hidden="true">{known.length ? <path d={arrowPath(known)} /> : <path class="none" d="M-.25 0H.25" />}</svg>;
}
const say = (t: string[]) => t.filter(x => x in TURN_NAMES).map(x => TURN_NAMES[x]).join(' and ') || 'no arrow';
export const toTag = (l: string[][]) => l.every(t => !t.length) ? '' : l.map(t => t.join(';') || 'none').join('|');

/** Read-only row of lanes, left to right as the driver sees them. */
export function LaneStrip({ lanes, turns }: { lanes: number; turns: string[][] | null }) {
  return <span class="strip">{Array.from({ length: lanes }, (_, i) => <span key={i} title={`Lane ${i + 1}: ${say(turns?.[i] ?? [])}`}><Arrow turns={turns?.[i] ?? []} size={20} /></span>)}</span>;
}

/** Road section for one direction. Pick a lane, then switch its arrows on or off. */
export function LaneEditor({ title, value, min, onChange }: { title: string; value: string[][]; min: number; onChange: (v: string[][]) => void }) {
  const [sel, setSel] = useState(0), at = Math.min(sel, value.length - 1), id = `lanes-${title.replace(/\W/g, '')}`;
  const flip = (t: string) => onChange(value.map((l, i) => i !== at ? l : l.includes(t) ? l.filter(q => q !== t) : [...l, t]));
  const insert = (side: 0 | 1) => { const v = [...value]; v.splice(side ? v.length : 0, 0, []); onChange(v); setSel(side ? v.length - 1 : 0); };
  return <fieldset class="lanes"><legend>{title}</legend>
    <div class="road" role="group" aria-label={`${value.length} lanes, left to right`}>
      <button type="button" class="edge" disabled={value.length >= 8} onClick={() => insert(0)} aria-label="Add a lane on the left">+</button>
      {value.map((l, i) => <button type="button" key={i} class={cx('lane', i === at && 'on')} aria-pressed={i === at} aria-label={`Lane ${i + 1} from the left, ${say(l)}`} onClick={() => setSel(i)}><Arrow turns={l} size={34} /><small>{i + 1}</small></button>)}
      <button type="button" class="edge" disabled={value.length >= 8} onClick={() => insert(1)} aria-label="Add a lane on the right">+</button>
    </div>
    {value.length > 0 && <div class="turns" id={id} role="group" aria-label={`Arrows for lane ${at + 1}`}>
      {Object.entries(TURN_NAMES).map(([t, name]) => <button type="button" key={t} class={cx('turn', value[at].includes(t) && 'on')} aria-pressed={value[at].includes(t)} title={name} aria-label={name} onClick={() => flip(t)}><Arrow turns={[t]} size={22} /></button>)}
      <button type="button" class="small" disabled={value.length <= min} onClick={() => { onChange(value.filter((_, i) => i !== at)); setSel(Math.max(0, at - 1)); }}>Remove lane {at + 1}</button>
    </div>}
  </fieldset>;
}
