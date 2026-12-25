import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Edge } from '../../src/core/types';
import type { Mission, PlacePoint } from '../../src/game/api';
import { checkCorrection } from '../../server/corrections';
import { toWorld } from '../../server/geo';
import { ApiError, call, current, isAdmin, type AuditEntry, type Override, type OverrideState } from './api';
import { Changes, PickMap, SpotMap } from './map-page';
import { Confirm, cx, Empty, Field, n, OPS, Problem, Rebuild, State, useAction, useLoad, when } from './ui';
import { coverage, wayOf } from './world';

type Ask = null | { title: string; verb: string; text?: string; danger?: boolean; run: (reason: string) => Promise<unknown> };
const parseJson = (s: string) => { try { return JSON.parse(s); } catch (e) { throw new ApiError(400, 'json', `This is not valid JSON. ${(e as Error).message}`); } };

/* Review */
export function Review({ id, open }: { id: string | null; open: (id: string | null) => void }) {
  const [filter, setFilter] = useState<OverrideState | 'all'>('all'), list = useLoad(() => call<{ overrides: Override[] }>('GET', 'overrides').then(r => r.overrides));
  const rows = (list.data ?? []).filter(o => filter === 'all' || o.state === filter), count = (s: string) => (list.data ?? []).filter(o => s === 'all' || o.state === s).length;
  return <div class="split">
    <section class="list"><header class="bar"><h1>Corrections</h1><div class="seg">{(['all', 'draft', 'approved', 'published', 'rejected'] as const).map(s => <button class={cx(filter === s && 'on')} aria-pressed={filter === s} onClick={() => setFilter(s)}>{s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)} <b>{count(s)}</b></button>)}</div></header>
      <Problem e={list.error} />
      {!rows.length ? <Empty>{list.busy ? 'Loading corrections' : filter === 'all' ? 'No corrections yet. Open the map, click a road and choose Edit values.' : `Nothing is ${filter}.`}</Empty>
        : <table class="grid"><thead><tr><th scope="col">Change</th><th scope="col">Reason</th><th scope="col">Author</th><th scope="col">State</th></tr></thead><tbody>{rows.map(o => <tr class={cx(o.id === id && 'on')}><td><button class="link" onClick={() => open(o.id)}>{OPS[o.body.op]}</button><small>{o.body.src ?? o.body.road?.name ?? o.body.landmark?.name ?? o.body.sign?.kind}</small></td><td class="wrap">{o.body.reason}</td><td>{o.body.author}<small>{o.body.date}</small></td><td><State s={o.state} /></td></tr>)}</tbody></table>}
    </section>
    <section class="detail">{id ? <Correction key={id} id={id} changed={() => void list.reload()} gone={() => { open(null); void list.reload(); }} /> : <Empty>Choose a correction to review it.</Empty>}</section>
  </div>;
}
function Correction({ id, changed, gone }: { id: string; changed: () => void; gone: () => void }) {
  const q = useLoad(() => call<{ override: Override; history: AuditEntry[] }>('GET', `overrides/${id}`), [id]), [ask, setAsk] = useState<Ask>(null), [edge, setEdge] = useState<Edge | null>(null), [edit, setEdit] = useState(false);
  if (!q.data) return q.error ? <Problem e={q.error} /> : <Empty>Loading</Empty>;
  const { override: o, history } = q.data, b = o.body, way = wayOf(b.src ?? ''), refresh = () => { void q.reload(); changed(); };
  const move = (state: OverrideState, title: string, verb: string, danger = false, text?: string) => setAsk({ title, verb, danger, text, run: async reason => { await call('PATCH', `overrides/${id}`, { rev: o.rev, state, reason }); refresh(); } });
  const mine = o.authorId !== null && history.some(h => h.action === 'override.create' && h.actor === current()?.user.name);
  return <>
    <header class="bar"><h2>{OPS[b.op]}</h2><State s={o.state} /></header>
    <SpotMap key={o.rev} o={o} onEdge={setEdge} />
    {b.set && <><Changes set={b.set} e={edge} />{o.state === 'published' && <p class="muted">Map now shows the last build, which may already contain this change.</p>}</>}
    <dl class="meta">
      {b.src && <><dt>Way</dt><dd>{way ? <a href={`https://www.openstreetmap.org/way/${way[1]}`} target="_blank" rel="noreferrer">{b.src}</a> : b.src}{b.all && ', whole way'}</dd></>}
      {b.road && <><dt>Road</dt><dd>{b.road.name} {b.road.ref}, box {b.road.box.join(', ')}{b.road.before && `, mapped limits older than ${b.road.before}`}{b.road.was && ` that still say ${b.road.was}`}</dd></>}
      {b.to_src && <><dt>Into</dt><dd>{b.to_src}</dd></>}
      {b.landmark && <><dt>Landmark</dt><dd>{b.landmark.action} {b.landmark.name}{b.landmark.size && `, ${b.landmark.size.join(' by ')} m`}{b.landmark.height && `, ${b.landmark.height} m high`}</dd></>}
      {b.sign && <><dt>Sign</dt><dd>{b.sign.action} {b.sign.kind.replace(/_/g, ' ')} {b.sign.value}{b.sign.heading !== undefined && `, facing ${b.sign.heading}°`}</dd></>}
      {b.near && <><dt>Near</dt><dd>{b.near.join(', ')} <a href={(([x, y]) => `#/map?x=${x.toFixed(0)}&y=${y.toFixed(0)}&z=3`)(toWorld(...b.near))}>Open on map</a></dd></>}
      <dt>Reason</dt><dd>{b.reason}</dd><dt>Evidence</dt><dd>{/^https:\/\/\S+$/.test(b.evidence) ? <a href={b.evidence} target="_blank" rel="noreferrer">{b.evidence}</a> : b.evidence}</dd><dt>Author</dt><dd>{b.author}, {b.date}</dd><dt>Id</dt><dd><code>{o.id}</code></dd>
    </dl>
    {edit ? <EditJson o={o} done={() => { setEdit(false); refresh(); }} cancel={() => setEdit(false)} /> : <div class="row">
      {isAdmin() && o.state === 'draft' && <button class="primary" onClick={() => move('approved', 'Approve this correction?', 'Approve', false, mine ? 'You wrote this correction yourself. The audit log shows that.' : undefined)}>Approve</button>}
      {isAdmin() && (o.state === 'draft' || o.state === 'approved') && <button onClick={() => move('rejected', 'Reject this correction?', 'Reject', true)}>Reject</button>}
      {isAdmin() && (o.state === 'approved' || o.state === 'rejected') && <button onClick={() => move('draft', 'Return to draft?', 'Return to draft')}>Return to draft</button>}
      {isAdmin() && o.state === 'published' && <button onClick={() => move('rejected', 'Withdraw this correction?', 'Withdraw', true, 'The file keeps it until the next publish.')}>Withdraw</button>}
      {o.state !== 'published' && <button onClick={() => setEdit(true)}>Edit</button>}
      {o.state !== 'published' && (isAdmin() || mine) && <button class="danger" onClick={() => setAsk({ title: 'Delete this correction?', verb: 'Delete', danger: true, text: 'It leaves the list. The audit log keeps its content.', run: async reason => { await call('DELETE', `overrides/${id}`, { rev: o.rev, reason }); setTimeout(gone); } })}>Delete</button>}
    </div>}
    <h3>History</h3><History rows={history} />
    {ask && <Confirm {...ask} onDone={ask.run} onClose={() => setAsk(null)} />}
  </>;
}
function EditJson({ o, done, cancel }: { o: Override; done: () => void; cancel: () => void }) {
  const { id: _, author: _a, date: _d, ...rest } = o.body, [text, setText] = useState(() => JSON.stringify(rest, null, 2)), [reason, setReason] = useState(''), a = useAction();
  return <form class="draft" onSubmit={e => { e.preventDefault(); void a.run(async () => { const correction = parseJson(text), err = checkCorrection(correction); if (err.length) throw new ApiError(400, 'invalid', err[0], err); await call('PUT', `overrides/${o.id}`, { rev: o.rev, correction, reason }); done(); }); }}>
    <Field label="Correction" hint="Same format as data/overrides/README.md. Saving returns it to draft."><textarea class="code" rows={14} spellcheck={false} value={text} onInput={e => setText(e.currentTarget.value)} /></Field>
    <Field label="Why do you edit it?"><input required minLength={5} maxLength={1000} value={reason} onInput={e => setReason(e.currentTarget.value)} /></Field>
    <Problem e={a.error} /><div class="row"><button class="primary" disabled={a.busy}>Save draft</button><button type="button" onClick={cancel}>Cancel</button></div>
  </form>;
}
function History({ rows }: { rows: AuditEntry[] }) {
  if (!rows.length) return <Empty>No entries.</Empty>;
  return <ol class="history">{rows.map(r => <li><div><b>{r.action.split('.')[1].replace(/_/g, ' ')}</b> by {r.actor} <time dateTime={r.at}>{when(r.at)}</time></div><p>{r.reason}</p><Diff a={r.before} b={r.after} /></li>)}</ol>;
}
const flat = (v: any, at = ''): [string, string][] => v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v).flatMap(([k, q]) => flat(q, at ? `${at}.${k}` : k)) : [[at, typeof v === 'string' ? v : JSON.stringify(v) ?? '']];
function Diff({ a, b }: { a: any; b: any }) {
  const A = new Map(flat(a ?? {})), B = new Map(flat(b ?? {})), rows = [...new Set([...A.keys(), ...B.keys()])].filter(k => A.get(k) !== B.get(k)); if (!rows.length) return null;
  return <details><summary>{a ? `${rows.length} ${rows.length === 1 ? 'field' : 'fields'} changed` : 'Show content'}</summary><table class="diff"><thead><tr><th scope="col">Field</th><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>{rows.slice(0, 60).map(k => <tr><th scope="row">{k.replace(/^body\./, '')}</th><td>{A.get(k) ?? '–'}</td><td>{B.get(k) ?? '–'}</td></tr>)}</tbody></table></details>;
}

/* Player reports */
export function Reports() {
  const [state, setState] = useState('open'), q = useLoad(() => call<{ reports: any[] }>('GET', `map-reports${state === 'all' ? '' : `?state=${state}`}`), [state]), [ask, setAsk] = useState<Ask>(null), rows = q.data?.reports ?? [];
  const set = (r: any, to: string, verb: string) => setAsk({ title: `${verb} this report?`, verb, run: async reason => { await call('PATCH', `map-reports/${r.id}`, { state: to, reason }); await q.reload(); } });
  return <section class="page"><header class="bar"><h1>Player reports</h1><div class="seg">{['open', 'confirmed', 'resolved', 'rejected', 'all'].map(s => <button class={cx(state === s && 'on')} aria-pressed={state === s} onClick={() => setState(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}</div></header>
    <Problem e={q.error} />
    {!rows.length ? <Empty>{q.busy ? 'Loading reports' : state === 'open' ? 'No open reports.' : 'No reports in this list.'}</Empty> : <table class="grid"><thead><tr><th scope="col">Kind</th><th scope="col">Note</th><th scope="col">Place</th><th scope="col">Map</th><th scope="col">Received</th><th scope="col">State</th><th scope="col">Action</th></tr></thead><tbody>{rows.map(r => { const [x, y] = toWorld(r.lon, r.lat); return <tr><td>{r.kind.replace(/[_-]/g, ' ')}</td><td class="wrap">{r.note || <span class="muted">No note</span>}</td><td><a href={`#/map?x=${x.toFixed(0)}&y=${y.toFixed(0)}&z=3`}>{r.lon.toFixed(5)}, {r.lat.toFixed(5)}</a><small>{r.src}</small></td><td>{r.mapVersion}</td><td>{when(r.at)}</td><td><State s={r.state} /></td><td class="actions">{r.state === 'open' && <button class="small" onClick={() => set(r, 'confirmed', 'Confirm')}>Confirm</button>}{(r.state === 'open' || r.state === 'confirmed') && <><button class="small" onClick={() => set(r, 'resolved', 'Resolve')}>Resolve</button><button class="small" onClick={() => set(r, 'rejected', 'Reject')}>Reject</button></>}{(r.state === 'resolved' || r.state === 'rejected') && <button class="small" onClick={() => set(r, 'open', 'Reopen')}>Reopen</button>}</td></tr>; })}</tbody></table>}
    {ask && <Confirm {...ask} onDone={ask.run} onClose={() => setAsk(null)} />}
  </section>;
}

/* Coverage */
export function CoveragePage() {
  const q = useLoad(coverage), [sort, setSort] = useState<'d' | 'km' | 'lanes' | 'speed' | 'conn'>('km'), [text, setText] = useState('');
  const rows = useMemo(() => (q.data ?? []).filter(c => `${c.d} ${c.ar}`.toLowerCase().includes(text.toLowerCase())).map(c => ({ ...c, lanes: c.km_main ? (c.km_lanes ?? 0) / c.km_main : null, speed: c.km_main ? (c.km_speed ?? 0) / c.km_main : null, conn: c.km ? (c.km_connected ?? 0) / c.km : null }))
    .sort((a, b) => sort === 'd' ? a.d.localeCompare(b.d) : sort === 'km' ? b.km - a.km : (a[sort] ?? 2) - (b[sort] ?? 2)), [q.data, sort, text]);
  const sum = (k: 'km' | 'km_main' | 'km_lanes' | 'km_speed') => (q.data ?? []).reduce((a, c) => a + (c[k] ?? 0), 0), Th = ({ k, t }: { k: typeof sort; t: string }) => <th scope="col" aria-sort={sort === k ? (k === 'km' ? 'descending' : 'ascending') : undefined}><button class={cx('sort', sort === k && 'on')} onClick={() => setSort(k)}>{t}</button></th>;
  const Share = ({ v }: { v: number | null }) => v == null ? <span class="muted">No main roads</span> : <span class="share"><i style={`--v:${v}`} />{Math.round(v * 100)}%</span>;
  return <section class="page"><header class="bar"><h1>Coverage by district</h1><input type="search" aria-label="Filter districts" placeholder="Filter districts" value={text} onInput={e => setText(e.currentTarget.value)} /></header>
    {q.data && <p class="muted">{n(sum('km'))} km of road in {q.data.length} districts. On main roads, {Math.round(sum('km_lanes') / sum('km_main') * 100)}% of the length has a mapped lane count and {Math.round(sum('km_speed') / sum('km_main') * 100)}% a mapped speed limit. The rest is inferred.</p>}
    <Problem e={q.error && new Error('coverage.json.gz is not there yet. The last build step writes it.')} />
    {rows.length > 0 && <table class="grid"><thead><tr><Th k="d" t="District" /><Th k="km" t="Road, km" /><Th k="lanes" t="Lanes mapped" /><Th k="speed" t="Speed mapped" /><Th k="conn" t="Connected" /><th scope="col">Status</th></tr></thead><tbody>{rows.slice(0, 400).map(c => <tr><td><a href={`#/map?x=${c.x}&y=${c.y}&z=0.5`}>{c.d || c.ar}</a>{c.d && c.ar && <small><bdi lang="ar">{c.ar}</bdi></small>}</td><td class="num">{n(c.km, 1)}</td><td><Share v={c.lanes} /></td><td><Share v={c.speed} /></td><td><Share v={c.conn} /></td><td><State s={c.status} /></td></tr>)}</tbody></table>}
  </section>;
}

/* Missions */
const blank = (): Mission => ({ id: '', title: '', mode: 'mission', kind: 'journey', from: { name: '', x: 0, y: 0, kind: 'road' }, to: { name: '', x: 0, y: 0, kind: 'road' }, brief: '', objectives: ['Reach the destination'], hazards: [], reward: 200, level: 1 });
export function Missions() {
  const q = useLoad(() => call<{ missions: { id: string; rev: number; updated: string; mission: Mission }[] }>('GET', 'missions').then(r => r.missions)), [sel, setSel] = useState<{ rev: number; m: Mission } | null>(null);
  return <div class="split"><section class="list"><header class="bar"><h1>Missions</h1><button onClick={() => setSel({ rev: 0, m: blank() })}>New mission</button></header><Problem e={q.error} />
    {!q.data?.length ? <Empty>{q.busy ? 'Loading missions' : 'No missions on the server. The missions that ship with the game are not listed here.'}</Empty> : <table class="grid"><thead><tr><th scope="col">Mission</th><th scope="col">Kind</th><th scope="col">Level</th><th scope="col">Changed</th></tr></thead><tbody>{q.data.map(r => <tr class={cx(sel?.m.id === r.id && 'on')}><td><button class="link" onClick={() => setSel({ rev: r.rev, m: r.mission })}>{r.mission.title}</button><small>{r.id}</small></td><td>{r.mission.kind}</td><td class="num">{r.mission.level}</td><td>{when(r.updated)}</td></tr>)}</tbody></table>}</section>
    <section class="detail">{sel ? <MissionForm key={`${sel.m.id}:${sel.rev}`} start={sel} done={m => { setSel(m); void q.reload(); }} /> : <Empty>Choose a mission, or make a new one.</Empty>}</section></div>;
}
function MissionForm({ start, done }: { start: { rev: number; m: Mission }; done: (m: { rev: number; m: Mission } | null) => void }) {
  const [m, setM] = useState(start.m), [pick, setPick] = useState<'from' | 'to'>('from'), [reason, setReason] = useState(''), [ask, setAsk] = useState(false), a = useAction(), put = (p: Partial<Mission>) => setM(q => ({ ...q, ...p })), lines = (s: string) => s.split('\n').map(t => t.trim()).filter(Boolean);
  const points = useMemo(() => [{ x: m.from.x, y: m.from.y, label: 'Start' }, { x: m.to.x, y: m.to.y, label: 'End' }], [m.from, m.to]);
  const Sel = ({ k, list }: { k: 'mode' | 'kind' | 'weather' | 'density'; list: string }) => <Field label={k[0].toUpperCase() + k.slice(1)}><select value={m[k] ?? ''} onChange={e => put({ [k]: e.currentTarget.value || undefined } as Partial<Mission>)}>{(k === 'weather' || k === 'density') && <option value="">Player's setting</option>}{list.split(' ').map(v => <option value={v}>{v}</option>)}</select></Field>;
  const place = (k: 'from' | 'to', t: string) => <fieldset class="place"><legend><label><input type="radio" name="pick" checked={pick === k} onChange={() => setPick(k)} /> {t}</label></legend><input aria-label={`${t} name`} required maxLength={120} placeholder="Name" value={m[k].name} onInput={e => put({ [k]: { ...m[k], name: e.currentTarget.value } } as Partial<Mission>)} />{(['x', 'y'] as const).map(c => <input type="number" step="any" aria-label={`${t} ${c}, metres`} value={m[k][c]} onInput={e => put({ [k]: { ...m[k], [c]: Number(e.currentTarget.value) } } as Partial<Mission>)} />)}</fieldset>;
  return <form class="draft" onSubmit={e => { e.preventDefault(); void a.run(async () => { const r = await call('PUT', `missions/${encodeURIComponent(m.id)}`, { rev: start.rev, mission: m, reason }); done({ rev: r.rev, m: r.mission }); }); }}>
    <header class="bar"><h2>{start.rev ? m.title : 'New mission'}</h2>{start.rev > 0 && <button type="button" class="danger" onClick={() => setAsk(true)}>Delete</button>}</header>
    <div class="two"><Field label="Id"><input required pattern="[a-z0-9][a-z0-9_\-]+" disabled={start.rev > 0} value={m.id} onInput={e => put({ id: e.currentTarget.value })} /></Field><Field label="Title"><input required minLength={2} maxLength={120} value={m.title} onInput={e => put({ title: e.currentTarget.value })} /></Field></div>
    <Field label="Brief"><textarea required rows={3} maxLength={2000} value={m.brief} onInput={e => put({ brief: e.currentTarget.value })} /></Field>
    <p class="muted">Choose start or end, then click the map.</p>{place('from', 'Start')}{place('to', 'End')}
    <PickMap points={points} onPick={(x, y, name) => { const old: PlacePoint = m[pick]; put({ [pick]: { ...old, x, y, name: old.name || name } } as Partial<Mission>); }} />
    <div class="two"><Sel k="mode" list="mission navigate commute school assessment memory hazard parking explore free" /><Sel k="kind" list="journey lesson assessment hazard parking daily weekly" /><Sel k="weather" list="clear haze fog rain dust sandstorm" /><Sel k="density" list="empty light normal peak jam" />
      <Field label="Reward, AED"><input type="number" min={0} max={1000000} required value={m.reward} onInput={e => put({ reward: Number(e.currentTarget.value) })} /></Field><Field label="Level"><input type="number" min={0} max={200} required value={m.level} onInput={e => put({ level: Number(e.currentTarget.value) })} /></Field></div>
    <Field label="Objectives, one per line"><textarea rows={3} value={m.objectives.join('\n')} onChange={e => put({ objectives: lines(e.currentTarget.value) })} /></Field><Field label="Hazards, one per line"><textarea rows={2} value={m.hazards.join('\n')} onChange={e => put({ hazards: lines(e.currentTarget.value) })} /></Field>
    <Field label="Reason for the change"><input required minLength={5} maxLength={1000} value={reason} onInput={e => setReason(e.currentTarget.value)} /></Field>
    <Problem e={a.error} /><div class="row"><button class="primary" disabled={a.busy}>Save mission</button></div>
    {ask && <Confirm title="Delete this mission?" verb="Delete" danger onClose={() => setAsk(false)} onDone={async why => { await call('DELETE', `missions/${encodeURIComponent(m.id)}`, { rev: start.rev, reason: why }); setTimeout(() => done(null)); }} />}
  </form>;
}

/* Rules */
const VER: Record<string, string> = { verified_primary: 'Primary source', verified_secondary: 'Secondary source', unverified: 'Unverified' };
const FORM = ['title', 'description', 'explanation', 'severity', 'verification', 'last_verified', 'effective_date', 'source'];
const Ver = ({ v }: { v: string }) => <span class={`ver ${v}`}>{VER[v] ?? v}</span>;
export function Rules() {
  const [version, setVersion] = useState(''), q = useLoad(() => call<any>('GET', version ? `rules/versions/${version}` : 'rules'), [version]), vs = useLoad(() => call<{ versions: any[] }>('GET', 'rules/versions').then(r => r.versions)), [draft, setDraft] = useState<any>(null), [id, setId] = useState(''), [filter, setFilter] = useState(''), [ask, setAsk] = useState(false), [note, setNote] = useState('');
  const data = draft ?? q.data, latest = !version || vs.data?.[0]?.version === version, rules: any[] = data?.rules ?? [], shown = rules.filter(r => !filter || r.verification === filter), rule = rules.find(r => r.id === id), can = isAdmin() && latest;
  const change = (r: any) => { setNote(''); setDraft({ ...data, rules: rules.map(o => o.id === r.id ? r : o) }); };
  const next = (v: string) => { const p = v.split('.').map(Number); p[2]++; return p.join('.'); };
  return <div class="split"><section class="list"><header class="bar"><h1>Driving rules</h1><Field label="Version"><select value={version} disabled={!!draft} onChange={e => setVersion(e.currentTarget.value)}><option value="">Latest</option>{vs.data?.map(v => <option value={v.version}>{v.version}, {v.at.slice(0, 10)}</option>)}</select></Field>{q.data && !draft && <a href={URL.createObjectURL(new Blob([`${JSON.stringify(q.data, null, 2)}\n`], { type: 'application/json' }))} download={`uae-dubai.${q.data.version}.json`}>Download</a>}</header>
    <Problem e={q.error} />{note && <p class="ok" role="status">{note}</p>}
    {draft && <div class="pending"><p>You have changes that are not saved.</p><div class="row"><button class="primary" onClick={() => setAsk(true)}>Save as version {next(q.data.version)}</button><button onClick={() => setDraft(null)}>Discard</button></div></div>}
    <div class="seg">{['', ...Object.keys(VER)].map(v => <button class={cx(filter === v && 'on')} aria-pressed={filter === v} onClick={() => setFilter(v)}>{v ? VER[v] : 'All'} <b>{rules.filter(r => !v || r.verification === v).length}</b></button>)}</div>
    {!shown.length ? <Empty>{q.busy ? 'Loading rules' : 'No rules in this list.'}</Empty> : <table class="grid"><thead><tr><th scope="col">Rule</th><th scope="col">Severity</th><th scope="col">Fine</th><th scope="col">Checked</th><th scope="col">Source</th></tr></thead><tbody>{shown.map(r => <tr class={cx(r.id === id && 'on')}><td><button class="link" onClick={() => setId(r.id)}>{r.title}</button><small>{r.id}, {r.category.replace(/_/g, ' ')}</small></td><td>{r.severity}</td><td class="num nowrap">{r.penalty?.fine_aed != null ? `AED ${n(r.penalty.fine_aed)}` : '–'}</td><td class="nowrap">{r.last_verified}</td><td><Ver v={r.verification} /></td></tr>)}</tbody></table>}
  </section><section class="detail">{rule ? <Rule key={`${rule.id}${data.version}`} r={rule} change={can ? change : null} /> : <Empty>Choose a rule to see its source and penalty.</Empty>}</section>
    {ask && <Confirm title={`Save rules version ${next(q.data.version)}?`} text="The old version stays available. The game reads the file in data/rules, so download the new version and put it there for the next game build." verb="Save version" onClose={() => setAsk(false)} onDone={async reason => { const v = next(q.data.version); await call('PUT', 'rules', { rules: { ...draft, version: v, compiled: new Date().toISOString().slice(0, 10) }, reason }); setDraft(null); setVersion(''); setNote(`Saved version ${v}.`); await Promise.all([q.reload(), vs.reload()]); }} />}
  </div>;
}
function Rule({ r, change }: { r: any; change: ((r: any) => void) | null }) {
  const [edit, setEdit] = useState(false), rest = Object.fromEntries(Object.entries(r).filter(([k]) => !FORM.includes(k))), [v, setV] = useState(r), [json, setJson] = useState(''), a = useAction(), put = (p: any) => setV((q: any) => ({ ...q, ...p }));
  const penalties = r.penalty_tiers ?? (r.penalty ? [r.penalty] : []);
  if (edit) return <form class="draft" onSubmit={e => { e.preventDefault(); void a.run(async () => { const o = parseJson(json); if (o?.id !== r.id) throw new ApiError(400, 'id', 'Keep the rule id.'); change!({ ...Object.fromEntries(Object.keys(r).filter(k => k in v || k in o).map(k => [k, FORM.includes(k) ? v[k] : o[k]])), ...Object.fromEntries(Object.entries(o).filter(([k]) => !FORM.includes(k))) }); setEdit(false); }); }}>
    <h2>Edit {r.id}</h2><Field label="Title"><input required value={v.title} onInput={e => put({ title: e.currentTarget.value })} /></Field><Field label="Description"><textarea required rows={4} value={v.description} onInput={e => put({ description: e.currentTarget.value })} /></Field><Field label="Explanation for the player"><textarea required rows={3} value={v.explanation} onInput={e => put({ explanation: e.currentTarget.value })} /></Field>
    <div class="two"><Field label="Severity"><select value={v.severity} onChange={e => put({ severity: e.currentTarget.value })}>{['critical', 'major', 'minor'].map(s => <option>{s}</option>)}</select></Field><Field label="Verification"><select value={v.verification} onChange={e => put({ verification: e.currentTarget.value })}>{Object.entries(VER).map(([k, t]) => <option value={k}>{t}</option>)}</select></Field><Field label="Last checked"><input type="date" required value={v.last_verified} onInput={e => put({ last_verified: e.currentTarget.value })} /></Field><Field label="In force since"><input type="date" value={v.effective_date ?? ''} onInput={e => put({ effective_date: e.currentTarget.value || null })} /></Field></div>
    <Field label="Source title"><input required value={v.source.title} onInput={e => put({ source: { ...v.source, title: e.currentTarget.value } })} /></Field><Field label="Source link"><input type="url" required value={v.source.url} onInput={e => put({ source: { ...v.source, url: e.currentTarget.value } })} /></Field><Field label="Publisher"><input required value={v.source.publisher} onInput={e => put({ source: { ...v.source, publisher: e.currentTarget.value } })} /></Field><label class="check"><input type="checkbox" checked={v.source.primary} onChange={e => put({ source: { ...v.source, primary: e.currentTarget.checked } })} /><span>This is an official source</span></label>
    <Field label="Penalty, detector and numbers" hint="JSON. The server checks every field before it saves."><textarea class="code" rows={14} spellcheck={false} value={json} onInput={e => setJson(e.currentTarget.value)} /></Field>
    <Problem e={a.error} /><div class="row"><button class="primary">Keep changes</button><button type="button" onClick={() => setEdit(false)}>Cancel</button></div></form>;
  return <><header class="bar"><h2>{r.title}</h2><Ver v={r.verification} /></header><p>{r.description}</p><p class="muted">{r.explanation}</p>
    {r.verification !== 'verified_primary' && <p class="warn">Nobody has confirmed this rule on an official page yet.</p>}
    <dl class="meta"><dt>Id</dt><dd>{r.id}</dd><dt>Category</dt><dd>{r.category.replace(/_/g, ' ')}</dd><dt>Severity</dt><dd>{r.severity}</dd><dt>Detector</dt><dd>{r.detector?.replace(/_/g, ' ') ?? 'None'}</dd><dt>In force since</dt><dd>{r.effective_date ?? 'Not known'}</dd><dt>Last checked</dt><dd>{r.last_verified}</dd><dt>Source</dt><dd><a href={r.source.url} target="_blank" rel="noreferrer">{r.source.title}</a><br /><span class="muted">{r.source.publisher}{r.source.primary ? ', official' : ''}</span></dd>{r.verification_note && <><dt>Note</dt><dd>{r.verification_note}</dd></>}{[['Rule numbers', r.params], ['Simulator numbers', r.simulator_params]].map(([t, p]) => Object.keys(p ?? {}).length > 0 && <><dt>{t}</dt><dd>{Object.entries(p).map(([k, q]) => <div>{k.replace(/_/g, ' ')}: {String(q)}</div>)}</dd></>)}</dl>
    <h3>Penalty</h3>{!penalties.length ? <p class="muted">No penalty is confirmed.</p> : <table class="diff"><thead><tr>{r.penalty_tiers && <th scope="col">Over, km/h</th>}<th scope="col">Fine</th><th scope="col">Points</th><th scope="col">Impounded</th><th scope="col">Note</th></tr></thead><tbody class="penalty">{penalties.map((p: any) => <tr>{r.penalty_tiers && <th scope="row">{p.over_min_kmh}{p.over_max_kmh ? ` to ${p.over_max_kmh}` : ' and more'}</th>}<td>{p.fine_aed == null ? 'Not known' : `AED ${n(p.fine_aed)}`}</td><td>{p.black_points ?? 'Not known'}</td><td>{p.impound_days == null ? 'Not known' : `${p.impound_days} days`}</td><td class="wrap">{p.note} <a href={p.source_url} target="_blank" rel="noreferrer">source</a></td></tr>)}</tbody></table>}
    {change ? <div class="row"><button onClick={() => { setV(r); setJson(JSON.stringify(rest, null, 2)); setEdit(true); }}>Edit rule</button></div> : <p class="muted">Only an admin can edit the latest version.</p>}</>;
}

/* Releases */
export function Releases() {
  const q = useLoad(() => call<any>('GET', 'releases')), [ask, setAsk] = useState<Ask>(null), r = q.data; if (!r) return <section class="page"><h1>Releases</h1>{q.error ? <Problem e={q.error} /> : <Empty>Loading releases</Empty>}</section>;
  const pending = r.pending.approved + r.pending.withdrawn, live = r.corrections[0], cur = r.map.find((m: any) => m.current);
  const waiting = [r.pending.approved && `${r.pending.approved} approved`, r.pending.withdrawn && `${r.pending.withdrawn} withdrawn`].filter(Boolean).join(' and ');
  return <section class="page"><header class="bar"><h1>Releases</h1></header><Problem e={q.error} />
    {r.fileError && <p class="warn">{r.fileError} Fix the file before you publish.</p>}{r.fileDrift && <p class="warn">Someone edited corrections.json by hand after the last release. A publish replaces those edits with the versions stored here.</p>}
    <h2>Corrections</h2><p>{waiting ? `${waiting} ${pending === 1 ? 'correction waits' : 'corrections wait'} for the next publish.` : 'No approved corrections wait for a publish.'}</p>
    {isAdmin() && <div class="row"><button class="primary" disabled={!pending && !r.fileDrift} onClick={() => setAsk({ title: 'Publish corrections?', verb: 'Publish', text: r.fileDrift ? 'This replaces the hand edits in data/overrides/corrections.json.' : 'This writes data/overrides/corrections.json. The game changes after the next map build.', run: async reason => { await call('POST', 'publish', { reason, acceptDrift: r.fileDrift }); await q.reload(); } })}>Publish corrections</button></div>}
    <h3>Map build</h3><Rebuild lines={r.rebuild} />
    <h3>History</h3><table class="grid"><thead><tr><th scope="col">Release</th><th scope="col">What</th><th scope="col">Corrections</th><th scope="col">Reason</th><th scope="col">By</th><th scope="col">Date</th><th scope="col">Action</th></tr></thead><tbody>{r.corrections.map((c: any) => <tr><td class="num">{c.id}</td><td>{c.kind === 'rollback' ? `Rollback to ${c.restores}` : c.kind === 'baseline' ? 'Starting point' : 'Publish'}</td><td class="num">{c.count}</td><td class="wrap">{c.reason}</td><td>{c.by}</td><td>{when(c.at)}</td><td>{c.id === live.id ? <State s="live" /> : isAdmin() && <button class="small" onClick={() => setAsk({ title: `Go back to release ${c.id}?`, verb: 'Roll back', danger: true, text: `The file will hold the ${c.count} corrections of that release. Newer corrections return to draft.`, run: async reason => { await call('POST', 'rollback', { release: c.id, reason }); await q.reload(); } })}>Roll back to this</button>}</td></tr>)}</tbody></table>
    <h2>Map builds</h2>{!r.map.length ? <Empty>No manifest found. Run the map build first.</Empty> : <>
      {cur && <dl class="meta wide"><dt>Version</dt><dd>{cur.version}, built {when(cur.built)}</dd><dt>Validation</dt><dd><State s={cur.validation} /></dd><dt>Sources</dt><dd>{cur.sources.map((s: any) => <div>{s.name} {s.version} <span class="muted">{s.licence}</span></div>)}</dd><dt>Coverage</dt><dd>{n(cur.coverage.km)} km of road, {n(cur.coverage.km_main)} km of main road. Lanes mapped on {n(cur.coverage.km_lanes)} km, speed on {n(cur.coverage.km_speed)} km.</dd><dt>Size</dt><dd>{n(cur.tiles)} tiles, {n((cur.bytes ?? 0) / 1e6, 1)} MB</dd><dt>Known issues</dt><dd><ul>{cur.known.map((k: string) => <li>{k}</li>)}</ul></dd></dl>}
      <table class="grid"><thead><tr><th scope="col">Version</th><th scope="col">Built</th><th scope="col">Sources</th><th scope="col">Validation</th><th scope="col">Road, km</th></tr></thead><tbody>{r.map.map((m: any) => <tr><td>{m.version} {m.current && <State s="live" />}</td><td>{when(m.built)}</td><td class="wrap">{m.sources.map((s: any) => `${s.name} ${s.version}`).join(', ')}</td><td>{m.validation}</td><td class="num">{n(m.coverage.km)}</td></tr>)}</tbody></table></>}
    {ask && <Confirm {...ask} onDone={ask.run} onClose={() => setAsk(null)} />}
  </section>;
}

/* Performance */
export function Performance() {
  const [days, setDays] = useState(30), q = useLoad(() => call<any>('GET', `metrics?days=${days}`), [days]), r = q.data;
  const Table = ({ rows, k, head }: { rows: any[]; k: string; head: string }) => <table class="grid"><thead><tr><th scope="col">{head}</th><th scope="col">Samples</th><th scope="col">Median fps</th><th scope="col">Slowest 5% fps</th><th scope="col">Dips below 30</th><th scope="col">Tile load, ms</th></tr></thead><tbody>{rows.map(t => <tr><td class="wrap">{t[k] || 'Not named'}</td><td class="num">{n(t.samples)}</td><td class="num">{n(t.fpsP50, 1)}</td><td class="num">{n(t.fpsP5, 1)}</td><td class="num">{t.samples ? `${Math.round(t.under30 * 100)}%` : '–'}</td><td class="num">{n(t.tileLoadMs)}</td></tr>)}</tbody></table>;
  return <section class="page"><header class="bar"><h1>Performance</h1><div class="seg">{[7, 30, 90].map(d => <button class={cx(days === d && 'on')} aria-pressed={days === d} onClick={() => setDays(d)}>{d} days</button>)}</div></header><Problem e={q.error} />
    <p class="muted">Players choose to send these samples. They hold no account, address or device id.</p>
    {!r ? !q.error && <Empty>Loading samples</Empty> : !r.all.samples ? <Empty>No samples in this period.</Empty> : <><h2>By device tier</h2><Table rows={[...r.tiers, { tier: 'All devices', ...r.all }]} k="tier" head="Tier" /><h2>By graphics chip</h2><Table rows={r.renderers} k="renderer" head="Graphics chip" /></>}
  </section>;
}

/* Audit */
export function Audit() {
  const [entity, setEntity] = useState(''), [rows, setRows] = useState<AuditEntry[]>([]), [more, setMore] = useState(true), a = useAction();
  const load = (before?: number) => a.run(async () => { const r = await call<{ entries: AuditEntry[] }>('GET', `audit?limit=100${entity ? `&entity=${entity}` : ''}${before ? `&before=${before}` : ''}`); setRows(q => before ? [...q, ...r.entries] : r.entries); setMore(r.entries.length === 100); });
  useEffect(() => { void load(); }, [entity]);
  return <section class="page"><header class="bar"><h1>Audit log</h1><Field label="Show"><select value={entity} onChange={e => setEntity(e.currentTarget.value)}><option value="">Everything</option>{[['override', 'Corrections'], ['release', 'Releases'], ['report', 'Player reports'], ['mission', 'Missions'], ['rules', 'Rules'], ['user', 'Roles']].map(([v, t]) => <option value={v}>{t}</option>)}</select></Field></header><Problem e={a.error} />
    {!rows.length ? <Empty>{a.busy ? 'Loading entries' : 'No entries.'}</Empty> : <table class="grid top"><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Action</th><th scope="col">Item</th><th scope="col">Reason and change</th></tr></thead><tbody>{rows.map(r => <tr><td>{when(r.at)}</td><td>{r.actor}</td><td>{r.action.replace(/[._]/g, ' ')}</td><td>{r.entity === 'override' ? <a href={`#/review/${r.entityId}`}>{r.entityId.slice(0, 12)}</a> : r.entityId.slice(0, 24)}</td><td class="wrap">{r.reason}<Diff a={r.before} b={r.after} /></td></tr>)}</tbody></table>}
    {more && rows.length > 0 && <button disabled={a.busy} onClick={() => void load(rows.at(-1)!.id)}>Load older entries</button>}
  </section>;
}
