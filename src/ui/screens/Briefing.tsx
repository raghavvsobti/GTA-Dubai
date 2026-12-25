import { useMemo } from 'preact/hooks';
import type { MissionPreview } from '../../game/api';
import type { Maneuver } from '../../core/guidance';
import { useRoadNames, useUi } from '../ctx';
import { Icon, ManeuverIcon } from '../icons';
import { MapView } from '../map/MapView';
import type { Pin } from '../map/view';
import { Bar, Btn, Credit, LaneStrip, Points } from '../parts';
import { usePlaceName } from './MapScreen';

/** Junctions worth studying: real decisions, with the ones that need a lane choice first in line for space. */
function keyJunctions(list: Maneuver[]) {
  const real = list.filter(m => m.kind !== 'depart' && m.kind !== 'arrive' && m.kind !== 'merge');
  if (real.length <= 8) return real;
  const rank = (m: Maneuver) => (m.lanes && m.lanes.good.some(g => !g) ? 2 : 0) + (m.kind === 'roundabout' || /exit|keep/.test(m.kind) ? 1 : 0), top = new Set([...real].sort((a, b) => rank(b) - rank(a)).slice(0, 8));
  return real.filter(m => top.has(m));
}

export function Briefing({ preview, onBack, onStart }: { preview: MissionPreview; onBack: () => void; onStart: () => void }) {
  const { api, tr, tx, mission: words, fmt, lang } = useUi(), name = usePlaceName(), road = useRoadNames(), { mission, route, maneuvers, signs, lanesMappedShare } = preview, text = words(mission), junctions = useMemo(() => keyJunctions(maneuvers), [maneuvers]);
  const routes = useMemo(() => [{ line: route.line, main: true }], [route]);
  const pins = useMemo<Pin[]>(() => [{ x: route.line[0], y: route.line[1], kind: 'from' }, ...(mission.via ?? []).map((p, i): Pin => ({ ...p, kind: 'stop', text: String(i + 1) })), { x: route.line[route.line.length - 2], y: route.line[route.line.length - 1], kind: 'to' }], [route]);
  const laneText = (m: Maneuver) => { const l = m.lanes; if (!l) return ''; const good = l.good.flatMap((g, i) => g ? [String(i + 1)] : []); return good.length === l.count ? tr('lane_any') : tr('lane_n_from', { n: fmt.list(good) }); };
  const share = Math.round(lanesMappedShare * 100);
  return <main class="briefing">
    <MapView still label={tr('preview')} routes={routes} pins={pins} focus={route.line} focusKey={mission.id + route.length} inset={{ l: 40, r: 40, t: 60, b: 40 }} />
    <section class="brief">
      <header class="sheet-sign sign"><button class="sign-back" aria-label={tr('back')} data-back onClick={onBack}><Icon n="back" flip /></button><div class="brief-title"><h1>{text.title}</h1><p>{name(mission.from)} <Icon n="chevron" size={16} flip /> {name(mission.to)}</p></div></header>
      <div class="sheet-body">
        <dl class="facts"><div><dt>{fmt.dist(route.length)}</dt><dd>{tr(`mode_${mission.mode}`)}</dd></div><div><dt>{fmt.time(route.time)}</dt><dd>{route.tolls.length ? tr('tolls', { names: fmt.list(route.tolls.map(tx)) }) : tr('no_tolls')}</dd></div>{mission.reward > 0 && <div><dt>{fmt.money(mission.reward)}</dt><dd>{tr('reward')}</dd></div>}</dl>
        {text.brief && <p>{text.brief}</p>}
        {mission.objectives.length > 0 && <><h2>{tr('b_learn')}</h2><Points ic="check" items={text.objectives} /></>}
        <h2>{tr('b_junctions')}</h2>
        {junctions.length ? <ol class="junctions">{junctions.map(m => <li key={m.at}><ManeuverIcon kind={m.kind} size={36} /><div><b>{m.kind === 'roundabout' && m.exitNo ? tr('mv_roundabout_n', { n: m.exitNo }) : tr(`mv_${m.kind}`)}{m.ref ? `, ${tr('exit_ref', { ref: m.ref })}` : ''}</b><span>{api.graph && road(api.graph.roadName(m.road, lang))[0]}</span><small>{fmt.dist(m.at)}</small></div>{m.lanes && m.lanes.count > 1 && <div class="junction-lanes"><LaneStrip lanes={m.lanes} /><small>{laneText(m)}{m.lanes.trust !== 'mapped' && <em>{tr('est')}</em>}</small></div>}</li>)}</ol> : <p>{tr('b_no_junctions')}</p>}
        {mission.hazards.length > 0 && <><h2>{tr('b_hazards')}</h2><Points ic="hazard" items={text.hazards} /></>}
        {signs.length > 0 && <><h2>{tr('b_signs')}</h2><ul class="signs">{signs.slice(0, 12).map(s => <li key={s} class="sign">{s}</li>)}</ul></>}
        <h2>{tr('b_lanes')}</h2><Bar value={share} /><p class="hint">{tr('b_lanes_d', { n: share })}</p>
      </div>
      <footer class="sheet-foot"><Btn look="go" ic="play" onClick={onStart}>{tr('start_drive')}</Btn></footer>
      <Credit />
    </section>
  </main>;
}
