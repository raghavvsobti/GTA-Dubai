import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Commute, Mission, MissionPreview } from '../../game/api';
import { useStore, useUi } from '../ctx';
import { ART, usePhotos } from '../art';
import { Icon } from '../icons';
import { Bar, Btn, Empty, Sheet, Stars, Tabs, Tile } from '../parts';
import { Briefing } from './Briefing';
import { usePlaceName } from './MapScreen';

type Kind = Mission['kind'];
/** Kinds that the title does not name. */
const OWN_KIND = new Set<Kind>(['daily', 'weekly', 'parking']);
const lengths = new Map<string, number>();
/** Road lengths come one by one while the player looks at the list, so the screen opens at once. */
function useLengths(list: Mission[]) {
  const { api } = useUi(), [, tick] = useState(0);
  useEffect(() => {
    let id: ReturnType<typeof setTimeout> | undefined; const todo = list.filter(m => m.kind !== 'parking' && !lengths.has(m.id));
    const step = () => { const m = todo.shift(); if (!m) return; const r = api.graph && api.plan(m.from, m.to, m.via ?? [], {})[0]; if (api.graph) lengths.set(m.id, r?.length ?? 0); tick(n => n + 1); id = setTimeout(step, 90); };
    id = setTimeout(step, 400); return () => clearTimeout(id);
  }, [list]); return (m: Mission) => lengths.get(m.id) ?? 0;
}
/** Every tile gets its own photo as long as the places near the route have enough of them. */
function useArt(list: Mission[], other: string) {
  const near = usePhotos(); return useMemo(() => { const used = new Set<string>(); return new Map(list.map(m => { const all = [m.to, ...(m.via ?? []), m.from].map(p => near(p, other)), pick = all.find(a => !used.has(a)) ?? all[0]; used.add(pick); return [m.id, pick]; })); }, [list, near(list[0]?.to, '')]);
}

/** Briefing for a mission id, with loading and failure states. */
function useBriefing() {
  const { api, tr, toast } = useUi(), [preview, set] = useState<MissionPreview | null>(null), [busy, setBusy] = useState('');
  const load = (id: string) => { setBusy(id); api.previewMission(id).then(p => { set(p); if (!p) toast(tr('b_failed')); }, () => toast(tr('b_failed'))).finally(() => setBusy('')); };
  const view = preview && <Briefing preview={preview} onBack={() => set(null)} onStart={() => void api.start({ mode: preview.mission.mode, mission: preview.mission.id, from: preview.mission.from, to: preview.mission.to, route: preview.route })} />;
  return { view, load, busy };
}

/** The missions as pictures: the ones you drive now first, the closed ones after them. The next one that you have not driven is large. */
function MissionTiles({ list, busy, other, onPick, kinds }: { list: Mission[]; busy: string; other: string; onPick: (id: string) => void; kinds?: boolean }) {
  const { api, tr, mission, fmt } = useUi(), p = useStore(api.profile), paper = !api.licensed(), far = useLengths(list), art = useArt(list, other), shut = (m: Mission) => paper || m.level > p.level;
  const sorted = [...list].sort((a, b) => +shut(a) - +shut(b)), next = sorted.find(m => !shut(m) && !p.missionsDone[m.id])?.id; if (next) sorted.unshift(...sorted.splice(sorted.findIndex(m => m.id === next), 1));
  return <div class="tiles">{sorted.map(m => { const d = far(m), done = p.missionsDone[m.id] ?? 0, score = p.play?.best[m.id]; return <Tile key={m.id} class={m.id === next ? 'tile-next' : ''} data-mission={m.id} art={art.get(m.id) ?? other} title={mission(m).title} aria-busy={busy === m.id}
    lock={paper ? tr('needs_licence') : shut(m) ? tr('needs_level', { n: m.level }) : undefined} tag={m.reward > 0 && fmt.money(m.reward)} onClick={() => onPick(m.id)}
    sub={busy === m.id ? tr('b_loading') : <><span>{[kinds && OWN_KIND.has(m.kind) && tr(`kind_${m.kind}`), d > 0 && fmt.dist(d)].filter(Boolean).join(' · ')}</span>{score !== undefined ? <Stars score={score} /> : done > 0 && <Icon n="check" size={18} />}</>} />; })}</div>;
}

export function Missions() {
  const { api, tr, tab } = useUi(), [view, setView] = useState<'missions' | 'commutes'>(tab === 'commutes' ? 'commutes' : 'missions'), [kind, setKind] = useState<Kind | 'all'>('all'), brief = useBriefing();
  useEffect(() => { if (api.missions.some(m => m.id === tab)) brief.load(tab); }, []);
  const kinds = useMemo(() => [...new Set(api.missions.map(m => m.kind))], []), list = useMemo(() => api.missions.filter(m => kind === 'all' || m.kind === kind), [kind]);
  if (brief.view) return brief.view;
  return <Sheet wide title={view} side={<Tabs label={tr('missions')} value={view} onPick={setView} items={[{ id: 'missions', label: tr('missions') }, { id: 'commutes', label: tr('commutes') }]} />}>
    {view === 'commutes' ? <Commutes /> : <>
      <div class="toggles chips">{(['all', ...kinds] as const).map(k => <button key={k} class="toggle" aria-pressed={k === kind} onClick={() => setKind(k)}>{tr(k === 'all' ? 'all' : `kind_${k}`)}</button>)}</div>
      {list.length ? <MissionTiles kinds={kind === 'all'} list={list} busy={brief.busy} other={ART.missions} onPick={brief.load} /> : <Empty ic="flag">{tr('no_missions')}</Empty>}
    </>}
  </Sheet>;
}

function Commutes() {
  const { api, tr, fmt, open } = useUi(), p = useStore(api.profile), name = usePlaceName(), plan = <Btn look={p.commutes.length ? 'plain' : 'go'} ic="plus" onClick={() => open('map', 'commute')}>{tr('c_plan')}</Btn>;
  const word = (f: number) => tr(f < 25 ? 'c_f0' : f < 55 ? 'c_f1' : f < 85 ? 'c_f2' : 'c_f3');
  const go = (c: Commute, mode: 'commute' | 'memory') => void api.start({ mode, commute: c.id, from: c.from, to: c.to });
  if (!p.commutes.length) return <Empty ic="commute" action={plan}>{tr('c_empty')}</Empty>;
  return <><p class="hint">{tr('c_intro')}</p><div class="cards">{p.commutes.map(c => <article key={c.id} class="commute">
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
  return <Sheet wide title="school"><p class="hint">{tr('school_d')}</p><MissionTiles list={api.lessons} busy={brief.busy} other={ART.school} onPick={brief.load} /></Sheet>;
}
