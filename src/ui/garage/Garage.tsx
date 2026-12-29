/**
 * Choose a car. Knows nothing about what happens next: Explore Dubai, a running drive and Race use it with their own main button.
 *   <Garage title="Race" car={id} onPick={setId} go={{ text: 'Choose the road', act }} why={id => fits(id) ? null : 'Low cars get stuck in the sand.'} />
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { BIKE_CARS } from '../../game/fun/bikes';
import { useStore, useUi } from '../ctx';
import { Icon, type IconName } from '../icons';
import { ownLook } from '../paints';
import { Go, Kinds, LineCar, ofKind, Stand, type Kind } from './Stand';
import { lineOf } from './words';

export interface GarageProps {
  /** name of the screen */ title: string; /** the chosen car */ car: string; onPick(id: string): void;
  /** the main button in its corner */ go: { text: string; ic?: IconName; act(): void };
  /** only these cars, in the order of the line. Without it: all cars and motorbikes */ cars?: readonly string[];
  /** Why a car does not fit, null when it does. Cars that fit stand first. The reason stands under the name of the car. */ why?: (id: string) => string | null;
  /** A car that does not fit may be taken all the same. Without it the main button is closed for it. */ anyway?: boolean;
  /** quieter buttons before the main one */ also?: ComponentChildren; onBack?: () => void;
}
export function Garage({ title, car, onPick, go, cars, why, anyway, also, onBack }: GarageProps) {
  const { api, lang } = useUi(), p = useStore(api.profile), [kind, setKind] = useState<Kind>('all'), first = useRef(car);
  const all = useMemo(() => { const l = [...api.cars, ...BIKE_CARS], own = cars ? cars.map(id => l.find(c => c.id === id)).filter(c => !!c) : l; return why ? [...own.filter(c => !why(c.id)), ...own.filter(c => why(c.id))] : own; }, [api, cars?.join(), why]);
  const shown = all.filter(c => ofKind(c, kind)), near = shown.findIndex(c => c.id === car);
  useEffect(() => { const id = setTimeout(() => api.ahead([1, -1, 2].map(d => shown[near + d]?.id).filter(q => !!q)), 350); return () => clearTimeout(id); }, [car, kind]);
  const paint = (id: string) => p.xpaint ?? p.cars.find(o => o.spec === id)?.colour ?? ownLook(id), spec = all.find(c => c.id === car) ?? all[0]; if (!spec) return null; const no = why?.(spec.id) ?? null;
  return <Stand title={title} car={spec} colour={paint(spec.id)} had={all.find(c => c.id === first.current)} onBack={onBack} also={also}
    line={no ? <span class="hall-no"><Icon n="info" size={20} />{no}</span> : lineOf(spec, lang)} onPaint={hex => api.profile.patch({ xpaint: hex, updated: new Date().toISOString() })}
    go={<Go text={go.text} ic={go.ic} off={!!no && !anyway} onPick={() => { api.ignite(spec.id); go.act(); }} />} tabs={<Kinds cars={all} value={kind} onPick={setKind} />}
    cars={shown.map(c => <LineCar key={c.id} car={c} colour={p.cars.find(o => o.spec === c.id)?.colour} on={c.id === spec.id} off={!!why?.(c.id)} onPick={() => onPick(c.id)} />)} />;
}
