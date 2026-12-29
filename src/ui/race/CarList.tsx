/** A plain list to choose a car, with the props of src/ui/garage/Garage.tsx. It stands here until that screen is merged; then Setup.tsx takes it instead. */
import { fw } from '../../game/fun/words';
import { kindOf } from '../../game/fun/cars';
import { SPECS } from '../../core/vehicle';
import { useUi } from '../ctx';
import { Icon, type IconName } from '../icons';
import { Btn } from '../parts';

export interface CarListProps { title: string; car: string; onPick(id: string): void; go: { text: string; ic?: IconName; act(): void }; cars?: readonly string[]; why?: (id: string) => string | null; anyway?: boolean; onBack?: () => void }
export function CarList({ title, car, onPick, go, cars, why, anyway, onBack }: CarListProps) {
  const { api, tr, tx, lang } = useUi(), own = cars ? cars.map(id => api.cars.find(c => c.id === id)).filter(c => !!c) : api.cars, list = why ? [...own.filter(c => !why(c.id)), ...own.filter(c => why(c.id))] : own, spec = list.find(c => c.id === car) ?? list[0], no = spec ? why?.(spec.id) ?? null : null;
  return <main class="race-cars"><header class="sheet-sign"><button type="button" class="sign-back" aria-label={tr('back')} data-back onClick={onBack}><Icon n="back" flip /></button><div class="brief-title"><h1>{title}</h1></div></header>
    <ul role="listbox" aria-label={title}>{list.map(c => { const w = why?.(c.id); return <li key={c.id} role="none"><button type="button" role="option" aria-selected={c.id === spec.id} class={w ? 'race-off' : ''} onClick={() => onPick(c.id)}><b dir="auto">{tx(c.name)}</b><small>{w ?? `${fw(`good_${kindOf(c, SPECS[c.id])[0]}`, lang)}`}</small></button></li>; })}</ul>
    <footer class="sheet-foot">{no && <p class="race-no"><Icon n="info" size={20} />{no}</p>}<Btn look="go" ic={go.ic} disabled={!!no && !anyway} onClick={go.act}>{go.text}</Btn></footer>
  </main>;
}
