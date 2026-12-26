import { useMemo } from 'preact/hooks';
import { lapText } from '../../game/play/track';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { MapView } from '../map/MapView';
import type { Pin } from '../map/view';
import { Btn, Credit, Points, Switch } from '../parts';
import { Hints } from '../play/Hints';
import { useGo, usePlay } from '../play/use';

/** Track day: the way around the circuit, what the lesson is about, and your best clean lap. */
export function Track() {
  const { api, tr, tx, back, fmt } = useUi(), { w } = usePlay(); useGo(!!api.circuit); const p = useStore(api.profile), s = useStore(api.settings), c = api.circuit, lap = p.play?.lap, own = p.cars[p.activeCar], car = api.cars.find(q => q.id === own?.spec), best = lap && api.cars.find(q => q.id === lap.car);
  const line = useMemo(() => { const l = new Float32Array(c ? c.n * 2 + 2 : 0); if (c) for (let i = 0; i <= c.n; i++) { l[i * 2] = c.x[i % c.n]; l[i * 2 + 1] = c.y[i % c.n]; } return l; }, [c]), routes = useMemo(() => c ? [{ line, main: true }] : [], [line]), pins = useMemo<Pin[]>(() => c ? [{ x: c.x[0], y: c.y[0], kind: 'to' }] : [], [c]); if (!c) return null;
  return <main class="briefing daily">
    <MapView still label={w('t_where')} routes={routes} pins={pins} focus={line} focusKey="track" inset={{ l: 40, r: 40, t: 60, b: 40 }} />
    <section class="brief">
      <header class="sheet-sign sign"><button class="sign-back" aria-label={tr('back')} data-back onClick={back}><Icon n="back" flip /></button><div class="brief-title"><h1>{w('t_day')}</h1><p>{w('t_where')}</p></div></header>
      <div class="sheet-body">
        <p><b>{w('t_only')}</b> {w('t_only_d')}</p>
        <dl class="facts"><div><dt>{fmt.dist(c.len)}</dt><dd>{w('t_len')}</dd></div><div><dt dir="ltr">{lap ? lapText(lap.time) : '–'}</dt><dd>{lap ? `${w('t_best')}${best ? `, ${tx(best.name)}` : ''}` : w('t_none')}</dd></div>{car && <div><dt class="fact-small">{tx(car.name)}</dt><dd>{w('t_car')}</dd></div>}</dl>
        <h2>{w('t_learn')}</h2><Points ic="check" items={[w('t_l1'), w('t_l2'), w('t_l3'), w('t_l4')]} />
        <Switch label={w('t_line')} hint={w('t_line_d')} value={s.trackLine} onPick={trackLine => api.settings.patch({ trackLine })} />
        <small class="hint">{w(c.widthEstimated ? 't_est' : 't_est_line')}</small>
      </div>
      <footer class="sheet-foot"><Btn look="go" ic="play" onClick={() => void api.startTrack()}>{w('t_start')}</Btn></footer>
      <Hints items={['ok', 'back']} /><Credit />
    </section>
  </main>;
}
