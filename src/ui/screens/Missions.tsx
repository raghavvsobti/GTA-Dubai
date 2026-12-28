import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Commute, Mission, MissionPreview } from '../../game/api';
import { useStore, useUi } from '../ctx';
import { ART, usePhotos } from '../art';
import { Icon } from '../icons';
import { Bar, Behind, Btn, Empty, Frame, Points, Sheet, Shot, Stars, Tabs } from '../parts';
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
    const step = () => { const m = todo.shift(); if (!m) return; const r = api.graph && api.plan(m.from, m.to, m.via ?? [], {}, true)[0]; if (api.graph) lengths.set(m.id, r?.length ?? 0); tick(n => n + 1); id = setTimeout(step, 90); };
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

/** The missions as large pictures in one row: the ones you drive now first, the closed ones after them. The first that you have not driven fills the screen. */
function Drives({ title, list, brief, other, side, kinds, hint }: { title: 'missions' | 'school'; list: Mission[]; brief: ReturnType<typeof useBriefing>; other: string; side?: ComponentChildren; kinds?: boolean; hint?: string }) {
  const { api, tr, mission, fmt } = useUi(), p = useStore(api.profile), paper = !api.licensed(), far = useLengths(list), art = useArt(list, other), shut = (m: Mission) => paper || m.level > p.level, [at, setAt] = useState('');
  const sorted = [...list].sort((a, b) => +shut(a) - +shut(b)), m = list.find(x => x.id === at) ?? sorted.find(x => !shut(x) && !p.missionsDone[x.id]) ?? sorted[0], text = m && mission(m), score = m && p.play?.best[m.id];
  if (!m) return <Sheet wide title={title} side={side}><Empty ic="flag">{tr('no_missions')}</Empty></Sheet>;
  const facts = [kinds || OWN_KIND.has(m.kind) ? tr(`kind_${m.kind}`) : '', far(m) > 0 ? fmt.dist(far(m)) : '', m.reward > 0 ? fmt.money(m.reward) : ''].filter(Boolean), busy = brief.busy === m.id;
  return <Frame title={title} cls="show-drives" view={<Behind src={art.get(m.id) ?? other} />} steps={side}
    card={<><header><h2>{text!.title}</h2><small>{facts.join(' · ')}</small></header>{score !== undefined ? <Stars score={score} /> : p.missionsDone[m.id] ? <p class="show-done"><Icon n="check" size={20} />{tr('r_done')}</p> : null}{text!.brief && <p>{text!.brief}</p>}{text!.objectives.length > 0 && <Points ic="check" items={text!.objectives.slice(0, 3)} />}{hint && <p class="show-note">{hint}</p>}</>}
    act={shut(m) ? <p class="show-short"><Icon n="lock" size={22} />{paper ? tr('needs_licence') : tr('needs_level', { n: m.level })}</p> : <Btn look="go" ic="road" data-mission={m.id} disabled={busy} onClick={() => brief.load(m.id)}>{tr(busy ? 'b_loading' : 'start')}</Btn>}
    strip={sorted.map(x => <Shot key={x.id} id={x.id} art={art.get(x.id) ?? other} title={mission(x).title} on={x.id === m.id} tag={shut(x) ? <><Icon n="lock" size={16} />{paper ? null : tr('level', { n: x.level })}</> : p.play?.best[x.id] !== undefined ? <Stars score={p.play.best[x.id]} /> : p.missionsDone[x.id] ? <Icon n="check" size={16} /> : null} onPick={() => setAt(x.id)} />)} />;
}

export function Missions() {
  const { api, tr, tab } = useUi(), [view, setView] = useState<'missions' | 'commutes'>(tab === 'commutes' ? 'commutes' : 'missions'), [kind, setKind] = useState<Kind | 'all'>('all'), brief = useBriefing();
  useEffect(() => { if (api.missions.some(m => m.id === tab)) brief.load(tab); }, []);
  const kinds = useMemo(() => [...new Set(api.missions.map(m => m.kind))], []), list = useMemo(() => api.missions.filter(m => kind === 'all' || m.kind === kind), [kind]);
  if (brief.view) return brief.view;
  if (view === 'commutes') return <Sheet wide title={view} side={<Tabs label={tr('missions')} value={view} onPick={setView} items={[{ id: 'missions', label: tr('missions') }, { id: 'commutes', label: tr('commutes') }]} />}><Commutes /></Sheet>;
  return <Drives title="missions" kinds={kind === 'all'} list={list} brief={brief} other={ART.missions} side={<div class="toggles chips">{(['all', ...kinds] as const).map(k => <button key={k} class="toggle" aria-pressed={k === kind} onClick={() => setKind(k)}>{tr(k === 'all' ? 'all' : `kind_${k}`)}</button>)}<button class="toggle" aria-pressed={false} onClick={() => setView('commutes')}><Icon n="commute" size={18} />{tr('commutes')}</button></div>} />;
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
  return <Drives title="school" list={api.lessons} brief={brief} other={ART.school} hint={tr('school_d')} />;
}
