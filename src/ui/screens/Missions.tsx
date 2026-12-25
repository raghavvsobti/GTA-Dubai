import { useEffect, useState } from 'preact/hooks';
import type { Commute, Mission, MissionPreview } from '../../game/api';
import { useStore, useUi } from '../ctx';
import { Icon, type IconName } from '../icons';
import { Bar, Btn, Empty, Sheet, Tabs } from '../parts';
import { Briefing } from './Briefing';
import { usePlaceName } from './MapScreen';

const KIND_ICON: Record<Mission['kind'], IconName> = { journey: 'road', lesson: 'school', assessment: 'check', hazard: 'hazard', parking: 'parking', daily: 'clock', weekly: 'star' };

/** Briefing for a mission id, with loading and failure states. */
function useBriefing() {
  const { api, tr, toast } = useUi(), [preview, set] = useState<MissionPreview | null>(null), [busy, setBusy] = useState('');
  const load = (id: string) => { setBusy(id); api.previewMission(id).then(p => { set(p); if (!p) toast(tr('b_failed')); }, () => toast(tr('b_failed'))).finally(() => setBusy('')); };
  const view = preview && <Briefing preview={preview} onBack={() => set(null)} onStart={() => void api.start({ mode: preview.mission.mode, mission: preview.mission.id, from: preview.mission.from, to: preview.mission.to, route: preview.route })} />;
  return { view, load, busy };
}

function MissionRow({ m, busy, onPick }: { m: Mission; busy: boolean; onPick: () => void }) {
  const { api, tr, mission, fmt } = useUi(), p = useStore(api.profile), name = usePlaceName(), done = p.missionsDone[m.id] ?? 0, paper = !api.licensed(), locked = paper || m.level > p.level;
  return <button class="row mission" disabled={locked} aria-busy={busy} onClick={onPick}>
    <Icon n={locked ? 'lock' : KIND_ICON[m.kind]} />
    <span class="row-main"><b>{mission(m).title}</b><span class="leg"><span>{name(m.from)}</span><Icon n="chevron" size={14} flip /><span>{name(m.to)}</span></span></span>
    <span class="row-end"><b>{fmt.money(m.reward)}</b><small>{busy ? tr('b_loading') : paper ? tr('needs_licence') : locked ? tr('needs_level', { n: m.level }) : done ? tr('done_n', { n: done }) : tr('not_done')}</small></span>
  </button>;
}

export function Missions() {
  const { api, tr, tab } = useUi(), [view, setView] = useState<'missions' | 'commutes'>(tab === 'commutes' ? 'commutes' : 'missions'), [kind, setKind] = useState<Mission['kind'] | 'all'>('all'), brief = useBriefing();
  useEffect(() => { if (api.missions.some(m => m.id === tab)) brief.load(tab); }, []);
  if (brief.view) return brief.view;
  const kinds = [...new Set(api.missions.map(m => m.kind))], list = api.missions.filter(m => kind === 'all' || m.kind === kind);
  return <Sheet title={view} side={<Tabs label={tr('missions')} value={view} onPick={setView} items={[{ id: 'missions', label: tr('missions') }, { id: 'commutes', label: tr('commutes') }]} />}>
    {view === 'commutes' ? <Commutes /> : <>
      <div class="toggles">{(['all', ...kinds] as const).map(k => <button key={k} class="toggle" aria-pressed={k === kind} onClick={() => setKind(k)}>{k === kind && <Icon n="check" size={16} />}{tr(k === 'all' ? 'all' : `kind_${k}`)}</button>)}</div>
      {list.length ? <div class="rows">{list.map(m => <MissionRow key={m.id} m={m} busy={brief.busy === m.id} onPick={() => brief.load(m.id)} />)}</div> : <Empty ic="flag">{tr('no_missions')}</Empty>}
    </>}
  </Sheet>;
}

function Commutes() {
  const { api, tr, fmt, open } = useUi(), p = useStore(api.profile), name = usePlaceName(), plan = <Btn look={p.commutes.length ? 'plain' : 'go'} ic="plus" onClick={() => open('map', 'commute')}>{tr('c_plan')}</Btn>;
  const word = (f: number) => tr(f < 25 ? 'c_f0' : f < 55 ? 'c_f1' : f < 85 ? 'c_f2' : 'c_f3');
  const go = (c: Commute, mode: 'commute' | 'memory') => void api.start({ mode, commute: c.id, from: c.from, to: c.to });
  if (!p.commutes.length) return <Empty ic="commute" action={plan}>{tr('c_empty')}</Empty>;
  return <><p class="hint">{tr('c_intro')}</p><div class="rows">{p.commutes.map(c => <article key={c.id} class="commute">
    <header><h2>{c.name}</h2><button class="tool" aria-label={`${tr('delete')} ${c.name}`} onClick={() => api.deleteCommute(c.id)}><Icon n="trash" size={20} /></button></header>
    <p class="leg"><span>{name(c.from)}</span><Icon n="chevron" size={14} flip /><span>{name(c.to)}</span></p>
    <div class="familiar"><span>{word(c.familiarity)}</span><Bar value={c.familiarity} /><b>{fmt.num(c.familiarity)}%</b></div>
    <footer><span>{c.runs ? fmt.list([tr('c_runs', { n: c.runs }), tr('c_best', { n: Math.round(c.best) })]) : tr('c_new')}</span><Btn look="quiet" onClick={() => go(c, 'memory')}>{tr('c_memory')}</Btn><Btn look="go" ic="play" onClick={() => go(c, 'commute')}>{tr('c_drive')}</Btn></footer>
  </article>)}</div>{plan}</>;
}

export function School() {
  const { api, tr, tab } = useUi(), brief = useBriefing();
  useEffect(() => { if (api.lessons.some(m => m.id === tab)) brief.load(tab); }, []);
  if (brief.view) return brief.view;
  return <Sheet title="school"><p class="hint">{tr('school_d')}</p><div class="rows">{api.lessons.map(m => <MissionRow key={m.id} m={m} busy={brief.busy === m.id} onPick={() => brief.load(m.id)} />)}</div></Sheet>;
}
