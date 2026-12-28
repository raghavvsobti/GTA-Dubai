import '../css/fun.css';
import { useMemo, useState } from 'preact/hooks';
import { SPECS } from '../../core/vehicle';
import { fw, type FunKey } from '../../game/fun/words';
import { FILTERS, kindOf, pickBars } from '../../game/fun/cars';
import { BIKE_CARS } from '../../game/fun/bikes';
import { useStore, useUi } from '../ctx';
import { ownLook } from '../paints';
import { CarTile, Paints, Turn } from '../screens/Life';
import { Btn, Frame } from '../parts';

/** Explore Dubai asks first: which car. All cars are free to take here, also those the player does not own. */
export function CarPick({ car, onPick, act }: { car: string; onPick: (id: string) => void; act: preact.ComponentChildren }) {
  const { api, tr, tx, fmt, lang } = useUi(), p = useStore(api.profile), [only, setOnly] = useState<(typeof FILTERS)[number] | 'bike'>('all');
  const all = useMemo(() => [...api.cars, ...BIKE_CARS], []), spec = all.find(c => c.id === car) ?? api.cars[0], colour = p.xpaint ?? p.cars.find(o => o.spec === spec.id)?.colour ?? ownLook(spec.id);
  const shown = useMemo(() => all.filter(c => only === 'all' || kindOf(c, SPECS[c.id]).includes(only)), [only]);
  const bars = pickBars(spec.bike ? all : api.cars, SPECS, spec.id), show: Record<string, string> = { speed: tr('u_kmh', { n: fmt.num(spec.topSpeed) }), quick: tr('u_sec', { n: fmt.num(spec.zeroTo100, 1) }), pull: `${fmt.num(SPECS[spec.id].torque)} Nm` };
  const label: Record<string, string> = { speed: tr('top_speed'), quick: tr('zero100'), pull: fw('pull', lang), strength: fw('strength', lang), sand: fw('sand', lang), grip: fw('grip', lang) };
  return <Frame cls="pick" title="x_title" act={act} view={<Turn car={spec} colour={colour} />}
    steps={<div class="chips pick-filters">{([...FILTERS, 'bike'] as const).map(f => <button key={f} type="button" class="toggle" aria-pressed={only === f} onClick={() => setOnly(f)}>{fw((f === 'all' ? 'all' : `f_${f}`) as FunKey, lang)}</button>)}</div>}
    strip={<>{shown.map(c => <CarTile key={c.id} car={c} colour={p.cars.find(o => o.spec === c.id)?.colour} on={c.id === spec.id} onPick={() => onPick(c.id)} />)}</>}
    card={<><header><b class="pick-head">{fw('pick', lang)}</b><h2>{tx(spec.name)}</h2><small>{fw(`good_${kindOf(spec, SPECS[spec.id])[0]}`, lang)}</small></header>
      <dl class="spec-bars">{bars.map(([k, v]) => <div key={k}><dt>{label[k]}</dt><dd>{show[k] ?? ''}</dd><i aria-hidden="true"><i style={{ '--v': v }} /></i></div>)}</dl>
      <Paints value={colour} onPick={hex => api.profile.patch({ xpaint: hex, updated: new Date().toISOString() })} /></>} />;
}
