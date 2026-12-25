import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CF, EF, type Edge } from '../../src/core/types';
import { checkCorrection, SIGN_KINDS, type CorrectionInput, type EdgeSet } from '../../server/corrections';
import { toWorld } from '../../server/geo';
import { call, isAdmin, type Override } from './api';
import { LaneEditor, LaneStrip, toTag } from './lanes';
import { COLOURS, MapView, TILE_SCALE, isOneway, type Mark, type Overlay } from './map/engine';
import { cx, Field, n, OPS, Problem, State, useAction } from './ui';
import { CLASSES, graph, heads, lonLat, names, nearOf, sameWay, wayOf } from './world';

type Tool = null | 'values' | 'close' | 'ban' | 'landmark' | 'sign';
const OVERLAYS: [Overlay, string][] = [['plain', 'Roads'], ['lanes', 'Lane counts'], ['speed', 'Speed limits'], ['elevation', 'Heights'], ['district', 'Districts']];

export function useMap(o: { x: number; y: number; scale: number }, setup: (m: MapView) => void) {
  const canvas = useRef<HTMLCanvasElement>(null), map = useRef<MapView | null>(null), [, tick] = useState(0);
  useEffect(() => { const m = new MapView(canvas.current!, o); map.current = m; m.onChange = () => tick(v => v + 1); setup(m); tick(1); if ((import.meta as any).env?.DEV) (globalThis as any).ddMap = m; return () => m.destroy(); }, []);
  return { canvas, map };
}

const startAt = () => { const q = new URLSearchParams(location.hash.split('?')[1] ?? ''), x = Number(q.get('x')), y = Number(q.get('y')), z = Number(q.get('z')); return q.has('x') && [x, y, z].every(Number.isFinite) ? { x, y, scale: z || 3 } : { x: 300, y: -600, scale: .55 }; };

export function MapPage({ open }: { open: (id: string) => void }) {
  const [edge, setEdge] = useState<Edge | null>(null), [stack, setStack] = useState<Edge[]>([]), [target, setTarget] = useState<Edge | null>(null), [tool, setTool] = useState<Tool>(null), [point, setPoint] = useState<[number, number] | null>(null);
  const [overlay, setOverlay] = useState<Overlay>('plain'), [overrides, setOverrides] = useState<Override[]>([]), [reports, setReports] = useState<any[]>([]), [saved, setSaved] = useState<Override | null>(null), [find, setFind] = useState(''), [findError, setFindError] = useState('');
  const live = useRef({ tool, edge }); live.current = { tool, edge };
  const { canvas, map } = useMap(startAt(), m => {
    m.onClick = (x, y, hits, mark) => {
      const { tool: t, edge: from } = live.current;
      if (mark && !t) { if (mark.shape === 'square') open(mark.id); else location.hash = '#/reports'; return; }
      if (t === 'landmark' || t === 'sign') { setPoint([x, y]); return; }
      if (t === 'ban') { const q = hits.find(h => h !== from && [from!.a, from!.b].some(k => k === h.a || k === h.b)); setTarget(q ?? hits.find(h => h !== from) ?? null); return; }
      if (t) return;
      setSaved(null); setPoint([x, y]); setStack(hits); setEdge(hits[0] ?? null);
    };
  });
  const load = () => { void call<{ overrides: Override[] }>('GET', 'overrides').then(r => setOverrides(r.overrides)).catch(() => {}); if (isAdmin()) void call('GET', 'map-reports?state=open').then(r => setReports(r.reports)).catch(() => {}); };
  useEffect(load, []);
  const m = map.current;
  useEffect(() => { if (m) { m.overlay = overlay; m.redraw(); } }, [overlay, m]);
  useEffect(() => { if (m) { m.selected = edge; m.target = target; m.pin = tool === 'landmark' || tool === 'sign' ? point : null; m.redraw(); } }, [edge, target, tool, point, m]);
  useEffect(() => {
    if (!m) return;
    m.marks = [...overrides.filter(o => o.body.near && o.state !== 'rejected').map((o): Mark => { const [x, y] = toWorld(...o.body.near!); return { id: o.id, x, y, shape: 'square', colour: COLOURS[o.state], label: OPS[o.body.op] }; }),
      ...reports.map((r): Mark => { const [x, y] = toWorld(r.lon, r.lat); return { id: r.id, x, y, shape: 'circle', colour: COLOURS.report, label: r.kind }; })];
    m.redraw();
  }, [overrides, reports, m]);
  const leave = () => { setTool(null); setTarget(null); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) leave(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  const save = async (c: CorrectionInput) => { const o = await call<Override>('POST', 'overrides', { correction: c }); setSaved(o); leave(); load(); };

  const search = async (e: Event) => {
    e.preventDefault(); setFindError(''); const q = find.trim(), num = q.split(/[\s,]+/).map(Number); if (!m || !q) return;
    if (num.length === 2 && num.every(Number.isFinite)) {
      const ll = num[0] > 50 && num[0] < 57 && num[1] > 22 && num[1] < 27 ? num : num[1] > 50 && num[1] < 57 && num[0] > 22 && num[0] < 27 ? [num[1], num[0]] : null; const [x, y] = ll ? toWorld(ll[0], ll[1]) : num; m.go(x, y, Math.max(m.scale, 2)); return;
    }
    if (/^w?\d{4,}(@\d+)?$/.test(q)) { const src = q[0] === 'w' ? q : `w${q}`, hit = [...m.world.edges.values()].find(k => sameWay(k.src, src)); if (hit) { const i = hit.x.length >> 1; m.go(hit.x[i], hit.y[i], Math.max(m.scale, 2)); setStack([hit]); setEdge(hit); } else setFindError('This way is not in the tiles on screen. Move the map near it first.'); return; }
    const g = await graph().catch(() => null), nm = await names().catch(() => []); if (!g) { setFindError('Road search needs the routing graph.'); return; }
    const low = q.toLowerCase(), ids = new Set(nm.flatMap((r, i) => r.some(t => t.toLowerCase().includes(low)) ? [i] : [])); let best = -1, bd = Infinity;
    for (let i = 0; i < g.m; i++) if (ids.has(g.name[i])) { const d = Math.hypot(g.nx[g.a[i]] / 10 - m.cx, g.ny[g.a[i]] / 10 - m.cy); if (d < bd) { bd = d; best = i; } }
    if (best < 0) setFindError('No road has this name.'); else m.go(g.nx[g.a[best]] / 10, g.ny[g.a[best]] / 10, 2);
  };
  const near = !!m && m.scale >= TILE_SCALE;
  return <div class="mapwrap">
    <div class="mapcol">
      <div class="mapbar">
        <form class="search" role="search" onSubmit={search}><input type="search" aria-label="Find a road, way id or coordinates" placeholder="Road, way id or lon, lat" value={find} onInput={e => { setFind(e.currentTarget.value); setFindError(''); }} /><button>Find</button></form>
        <div class="seg" role="group" aria-label="Map colours">{OVERLAYS.map(([k, t]) => <button aria-pressed={overlay === k} class={cx(overlay === k && 'on')} onClick={() => { setOverlay(k); if (k === 'district' && m && m.scale > .1) m.go(m.cx, m.cy, .045); }}>{t}</button>)}</div>
        <div class="seg"><button class={cx(tool === 'landmark' && 'on')} aria-pressed={tool === 'landmark'} onClick={() => { setTool(tool === 'landmark' ? null : 'landmark'); setEdge(null); setTarget(null); setPoint(null); setSaved(null); }}>Place landmark</button><button class={cx(tool === 'sign' && 'on')} aria-pressed={tool === 'sign'} onClick={() => { setTool(tool === 'sign' ? null : 'sign'); setTarget(null); setPoint(null); setSaved(null); }}>Place sign</button></div>
      </div>
      <div class="mapbox">
        <canvas ref={canvas} tabIndex={0} role="application" aria-label="Road map. Arrow keys move, plus and minus zoom, Enter selects the road at the centre." />
        <div class="zoom"><button aria-label="Zoom in" onClick={() => m?.zoom(1.6)}>+</button><button aria-label="Zoom out" onClick={() => m?.zoom(1 / 1.6)}>−</button><button class="wide" onClick={() => m?.go(-12000, -14000, .02)}>All</button></div>
        {findError && <div class="toast" role="alert">{findError}</div>}
        {tool === 'ban' && !target && <div class="toast">Click the road that drivers may not turn into.</div>}
        {(tool === 'landmark' || tool === 'sign') && !point && <div class="toast">Click the map to choose the position.</div>}
        {m && !near && !m.graph && !m.graphMissing && <div class="toast">Loading the road network</div>}
        {m && !near && m.graphMissing && <div class="toast">The routing graph is not built yet. Zoom in to see tiles.</div>}
        <Legend overlay={overlay} near={near} />
      </div>
      <p class="status">{m && <>{lonLat(m.cx, m.cy).map(v => v.toFixed(5)).join(', ')}<span>{near ? 'Full detail' : 'Overview. Zoom in to inspect roads.'}</span>{m.loading && <span>Loading</span>}<span>© OpenStreetMap contributors, Overture Maps Foundation</span></>}</p>
    </div>
    <aside class="panel" aria-label="Details">
      {saved && <div class="done" role="status"><p>Saved as a draft.</p><button class="small" onClick={() => open(saved.id)}>Open in review</button></div>}
      {tool === 'landmark' ? <LandmarkForm point={point} save={save} cancel={leave} />
        : tool === 'sign' ? <SignForm point={point} edge={edge} save={save} cancel={leave} />
          : edge && m ? tool === 'values' ? <ValuesForm e={edge} name={m.label(edge)} save={save} cancel={leave} /> : tool === 'close' ? <CloseForm e={edge} save={save} cancel={leave} /> : tool === 'ban' ? <BanForm e={edge} to={target} label={m.label} save={save} cancel={leave} />
            : <Inspector e={edge} stack={stack} pick={setEdge} m={m} tool={setTool} point={point} fixes={overrides.filter(o => o.body.src && sameWay(o.body.src, edge.src))} open={open} />
            : <div class="intro"><h2>Road details</h2><p>Zoom in and click a road to see its values and where each one comes from.</p><p>An orange value is inferred by the build. Nobody has mapped it.</p><dl class="keys"><dt>Arrow keys</dt><dd>Move the map</dd><dt>+ and −</dt><dd>Zoom</dd><dt>Enter</dt><dd>Select the road at the centre</dd><dt>Esc</dt><dd>Leave the current tool</dd></dl></div>}
    </aside>
  </div>;
}

function Legend({ overlay, near }: { overlay: Overlay; near: boolean }) {
  if (overlay === 'plain') return <ul class="legend">{near ? <><li><i style="background:#c92a2a" />Signal and stop line</li><li><i style="background:#a61e4d" />Stop sign</li><li><i style="background:#e67700" />Give way</li><li><i style="background:#1b6b3a" />Direction sign</li></> : null}<li><i class="sq" style={`background:${COLOURS.draft}`} />Draft</li><li><i class="sq" style={`background:${COLOURS.approved}`} />Approved</li><li><i class="sq" style={`background:${COLOURS.published}`} />Published</li>{isAdmin() && <li><i style={`background:${COLOURS.report}`} />Player report</li>}</ul>;
  if (overlay === 'district') return <ul class="legend"><li>Share of main road length with mapped lane counts</li></ul>;
  return <ul class="legend"><li><i class="bar" style={`background:${COLOURS.mapped}`} />{overlay === 'elevation' ? 'At ground level' : 'Mapped'}</li><li><i class="bar" style={`background:${COLOURS.inferred}`} />{overlay === 'elevation' ? 'Height inferred' : 'Inferred'}</li></ul>;
}

function Inspector({ e, stack, pick, m, tool, point, fixes, open }: { e: Edge; stack: Edge[]; pick: (e: Edge) => void; m: MapView; tool: (t: Tool) => void; point: [number, number] | null; fixes: Override[]; open: (id: string) => void }) {
  const way = wayOf(e.src), name = m.name(e.name), one = isOneway(e), off = [...e.o].reduce((a, b) => Math.max(a, Math.abs(b)), 0), low = Math.min(...e.o), high = Math.max(...e.o);
  const flags = ([[EF.ONEWAY, 'One way'], [EF.LINK, 'Ramp or link'], [EF.BRIDGE, 'Bridge'], [EF.TUNNEL, 'Tunnel'], [EF.ROUNDABOUT, 'Roundabout'], [EF.PRIVATE, 'Private access'], [EF.TOLL, 'Toll'], [EF.UNPAVED, 'Unpaved'], [EF.COVERED, 'Covered']] as const).filter(([b]) => e.flags & b).map(([, t]) => t);
  const Row = ({ k, children, inferred }: { k: string; children: ComponentChildren; inferred?: boolean }) => <tr><th scope="row">{k}</th><td>{children}</td><td>{inferred === undefined ? null : <span class={inferred ? 'prov inferred' : 'prov mapped'}>{inferred ? 'Inferred' : 'Mapped'}</span>}</td></tr>;
  return <>
    <header><h2>{name?.[0] || name?.[1] || name?.[2] || 'Road without a name'}</h2><p class="muted">{CLASSES[e.cls]}{name?.[2] && `, ${name[2]}`}{name?.[1] && <bdi lang="ar">{name[1]}</bdi>}</p></header>
    {stack.length > 1 && <div class="chips" role="group" aria-label="Roads at this point">{stack.slice(0, 6).map(q => <button class={cx('chip', q === e && 'on')} aria-pressed={q === e} onClick={() => pick(q)}>{m.label(q) || CLASSES[q.cls]}{q.lev !== 0 && ` (level ${q.lev})`}</button>)}</div>}
    <div class="row"><button class="primary" onClick={() => tool('values')}>Edit values</button><button onClick={() => tool('ban')}>Ban a turn</button><button onClick={() => tool('close')}>Close road</button></div>
    {fixes.length > 0 && <div class="fixes"><h3>Corrections on this way</h3>{fixes.slice(0, 6).map(o => <button class="linkrow" onClick={() => open(o.id)}><span>{OPS[o.body.op]}</span><State s={o.state} /></button>)}</div>}
    <table class="facts"><tbody>
      <Row k={one ? 'Lanes' : `Lanes ${heads(e)}`} inferred={!!(e.cf & CF.LANES)}>{e.lf} <LaneStrip lanes={e.lf} turns={e.turnF} /></Row>
      {!one && <Row k={`Lanes ${heads(e, true)}`} inferred={!!(e.cf & CF.LANES)}>{e.lb} <LaneStrip lanes={e.lb} turns={e.turnB} /></Row>}
      <Row k="Turn arrows" inferred={e.turnF || e.turnB ? !!(e.cf & CF.TURN) : undefined}>{e.turnF || e.turnB ? 'See the lanes above' : 'Not mapped'}</Row>
      <Row k="Speed limit" inferred={!!(e.cf & CF.SPEED)}>{e.speed} km/h</Row>
      <Row k="Lane width" inferred={!!(e.cf & CF.WIDTH)}>{e.lw.toFixed(2)} m</Row>
      <Row k="Paved width">{(e.hw * 2).toFixed(1)} m</Row>
      <Row k="Height" inferred={e.cf & CF.ELEV ? true : undefined}>{off < .1 ? 'On the ground' : `${low.toFixed(1)} to ${high.toFixed(1)} m above ground`}</Row>
      <Row k="Level">{e.lev}</Row>
      <Row k="Type">{flags.join(', ') || 'Two way'}</Row>
      <Row k="Direction">A to B runs {heads(e)}</Row>
      <Row k="Length">{n(e.len, 1)} m</Row>
      <Row k="Paint stops">{e.trimA.toFixed(1)} m from A, {e.trimB.toFixed(1)} m from B</Row>
    </tbody></table>
    <h3>Source</h3>
    <table class="facts"><tbody>
      <Row k="Way">{way ? <><a href={`https://www.openstreetmap.org/way/${way[1]}`} target="_blank" rel="noreferrer">{way[1]}</a> <a href={`https://www.openstreetmap.org/way/${way[1]}/history`} target="_blank" rel="noreferrer">history</a></> : e.src}</Row>
      {way?.[2] && <Row k="Version">{way[2]}</Row>}
      <Row k="Last edit">{e.date || 'Not known'}</Row>
      <Row k="Road piece">{e.id}, tile {e.tile.replace('_', ', ')}</Row>
      <Row k="End points">{e.a} to {e.b}</Row>
      {point && <Row k="Clicked point">{lonLat(...point).join(', ')}<br /><span class="muted">x {point[0].toFixed(1)}, y {point[1].toFixed(1)}</span></Row>}
    </tbody></table>
  </>;
}

function Evidence({ reason, evidence, set }: { reason: string; evidence: string; set: (k: 'reason' | 'evidence', v: string) => void }) {
  return <><Field label="Reason" hint="What is wrong today?"><textarea required rows={2} minLength={5} maxLength={1000} value={reason} onInput={e => set('reason', e.currentTarget.value)} /></Field>
    <Field label="Evidence" hint="A dated photo, a site visit, an OSM link or an official notice. Do not use Google Maps, Waze, HERE, TomTom or Mapbox."><textarea required rows={2} minLength={5} maxLength={1000} value={evidence} onInput={e => set('evidence', e.currentTarget.value)} /></Field></>;
}
/** Shared frame of every correction form. */
function Draft({ title, children, build, save, cancel, reason: r0 = '', evidence: e0 = '', verb = 'Save draft' }: { title: string; children?: ComponentChildren; build: () => Omit<CorrectionInput, 'reason' | 'evidence'> | string; save: (c: CorrectionInput) => Promise<unknown>; cancel: () => void; reason?: string; evidence?: string; verb?: string }) {
  const [t, setT] = useState({ reason: r0, evidence: e0 }), a = useAction(), [bad, setBad] = useState<{ message: string; details: string[] } | null>(null);
  return <form class="draft" onSubmit={e => {
    e.preventDefault(); setBad(null); const b = build(); if (typeof b === 'string') { setBad({ message: b, details: [] }); return; }
    const c = { ...b, reason: t.reason.trim(), evidence: t.evidence.trim() } as CorrectionInput, err = checkCorrection(c); if (err.length) { setBad({ message: err[0], details: err }); return; }
    void a.run(() => save(c));
  }}>
    <h2>{title}</h2>{children}<Evidence {...t} set={(k, v) => setT(q => ({ ...q, [k]: v }))} />
    <Problem e={bad ?? a.error} /><div class="row"><button class="primary" disabled={a.busy}>{a.busy ? 'Saving…' : verb}</button><button type="button" onClick={cancel}>Cancel</button></div>
  </form>;
}
const Scope = ({ all, set }: { all: boolean; set: (v: boolean) => void }) => <label class="check"><input type="checkbox" checked={all} onChange={e => set(e.currentTarget.checked)} /><span>Apply to the whole OSM way<small>Off: only the piece you selected.</small></span></label>;

function ValuesForm({ e, name, save, cancel }: { e: Edge; name: string; save: (c: CorrectionInput) => Promise<unknown>; cancel: () => void }) {
  const fit = (t: string[][] | null, k: number) => Array.from({ length: k }, (_, i) => t?.[i] ?? []), one = isOneway(e);
  const [f, setF] = useState(() => fit(e.turnF, e.lf)), [b, setB] = useState(() => fit(e.turnB, e.lb)), [speed, setSpeed] = useState(String(e.speed)), [lw, setLw] = useState(e.lw.toFixed(2)), [all, setAll] = useState(false), [confirmLanes, setCL] = useState(false), [confirmSpeed, setCS] = useState(false);
  const set = useMemo(() => {
    const s: EdgeSet = {}, lanes = f.length !== e.lf || b.length !== e.lb;
    if (lanes || confirmLanes) s.lanes = [f.length, b.length]; if (Number(speed) !== e.speed || confirmSpeed) s.speed = Number(speed); if (Math.abs(Number(lw) - e.lw) > .004) s.lane_width = Number(lw);
    const was = toTag(fit(e.turnF, e.lf)), wasB = toTag(fit(e.turnB, e.lb)), now = toTag(f), nowB = toTag(b);
    if (now !== was || (lanes && now)) s.turn_lanes = now; if (nowB !== wasB || (lanes && nowB)) s.turn_lanes_back = nowB; return s;
  }, [f, b, speed, lw, confirmLanes, confirmSpeed]);
  return <Draft title={`Edit ${name || 'road'}`} save={save} cancel={cancel} build={() => Object.keys(set).length ? { op: 'edge.set', src: e.src, near: nearOf(e), ...(all ? { all: true } : {}), set } : 'Nothing has changed yet.'}>
    <LaneEditor title={one ? 'Lanes, left to right' : `Lanes ${heads(e)}, left to right`} value={f} min={1} onChange={setF} />
    {!one && <LaneEditor title={`Lanes ${heads(e, true)}, left to right`} value={b} min={1} onChange={setB} />}
    {!!(e.cf & CF.LANES) && f.length === e.lf && b.length === e.lb && <label class="check"><input type="checkbox" checked={confirmLanes} onChange={q => setCL(q.currentTarget.checked)} /><span>The inferred lane count is right</span></label>}
    <div class="two"><Field label="Speed limit, km/h"><input type="number" min={5} max={160} step={5} required value={speed} onInput={q => setSpeed(q.currentTarget.value)} /></Field><Field label="Lane width, m"><input type="number" min={2} max={6} step={.01} required value={lw} onInput={q => setLw(q.currentTarget.value)} /></Field></div>
    {!!(e.cf & CF.SPEED) && Number(speed) === e.speed && <label class="check"><input type="checkbox" checked={confirmSpeed} onChange={q => setCS(q.currentTarget.checked)} /><span>The inferred speed limit is right</span></label>}
    <Scope all={all} set={setAll} />
    <Changes set={set} e={e} />
  </Draft>;
}
/** Current and proposed values side by side. */
export function Changes({ set, e }: { set: EdgeSet; e: Edge | null }) {
  const tag = (t: string[][] | null) => t ? toTag(t) || 'none' : 'not mapped';
  const rows: [string, string, string][] = []; const add = (k: string, a: string | null, b: unknown) => { if (b !== undefined) rows.push([k, a ?? '–', String(b) || 'none']); };
  add('Lanes', e && `${e.lf} + ${e.lb}`, set.lanes && set.lanes.join(' + ')); add('Speed limit', e && `${e.speed} km/h`, set.speed && `${set.speed} km/h`); add('Lane width', e && `${e.lw.toFixed(2)} m`, set.lane_width && `${set.lane_width} m`);
  add('Arrows', e && tag(e.turnF), set.turn_lanes); add('Arrows back', e && tag(e.turnB), set.turn_lanes_back);
  if (!rows.length) return <p class="muted">No change yet.</p>;
  return <table class="diff"><thead><tr><th scope="col">Value</th><th scope="col">Map now</th><th scope="col">Proposed</th></tr></thead><tbody>{rows.map(r => <tr><th scope="row">{r[0]}</th><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody></table>;
}
function CloseForm({ e, save, cancel }: { e: Edge; save: (c: CorrectionInput) => Promise<unknown>; cancel: () => void }) {
  const [all, setAll] = useState(false);
  return <Draft title="Close road" save={save} cancel={cancel} build={() => ({ op: 'edge.close', src: e.src, near: nearOf(e), ...(all ? { all: true } : {}) })}><p class="muted">The router stops using this road. The road stays visible in the world.</p><Scope all={all} set={setAll} /></Draft>;
}
function BanForm({ e, to, label, save, cancel }: { e: Edge; to: Edge | null; label: (e: Edge) => string; save: (c: CorrectionInput) => Promise<unknown>; cancel: () => void }) {
  const joined = to && [to.a, to.b].some(v => v === e.a || v === e.b), name = (q: Edge) => `${label(q) || CLASSES[q.cls]} (${q.src})`;
  return <Draft title="Ban a turn" save={save} cancel={cancel} build={() => !to ? 'Click the road that drivers may not turn into.' : !joined ? 'The two roads do not meet. Pick a road that touches this one.' : { op: 'ban.add', src: e.src, near: nearOf(e), to_src: to.src, to_near: nearOf(to) }}>
    <dl class="pair"><dt style={`--c:${COLOURS.select}`}>From</dt><dd>{name(e)}</dd><dt style={`--c:${COLOURS.target}`}>Into</dt><dd>{to ? name(to) : 'Not chosen'}</dd></dl>{to && !joined && <p class="warn">These roads do not share a junction.</p>}
  </Draft>;
}
const Where = ({ point }: { point: [number, number] | null }) => <p class="muted">{point ? `Position ${lonLat(...point).join(', ')}` : 'Click the map to choose the position.'}</p>;
const numberOr = (v: string) => v.trim() === '' ? undefined : Number(v);

function LandmarkForm({ point, save, cancel }: { point: [number, number] | null; save: (c: CorrectionInput) => Promise<unknown>; cancel: () => void }) {
  const [v, setV] = useState({ action: 'place', name: '', name_ar: '', rot: '0', l: '30', w: '30', height: '20' }), put = (k: string) => (e: any) => setV(q => ({ ...q, [k]: e.currentTarget.value }));
  return <Draft title="Place landmark" save={save} cancel={cancel} build={() => !point ? 'Click the map to choose the position.' : { op: 'landmark', near: lonLat(...point), landmark: v.action === 'remove' ? { action: 'remove', name: v.name.trim() } : { action: 'place', name: v.name.trim(), ...(v.name_ar.trim() ? { name_ar: v.name_ar.trim() } : {}), rot: numberOr(v.rot), size: [Number(v.l), Number(v.w)], height: numberOr(v.height) } }}>
    <Where point={point} /><p class="muted">{v.action === 'place' ? 'A name that exists moves that landmark. A new name gets a plain block of this size, or gives its height to the building that stands here.' : 'This removes the 3D model and the search entry. The building from the source map shows again.'}</p>
    <Field label="Action"><select value={v.action} onChange={put('action')}><option value="place">Add or move</option><option value="remove">Remove</option></select></Field>
    <Field label="Name"><input required minLength={2} maxLength={80} value={v.name} onInput={put('name')} /></Field>
    {v.action === 'place' && <><Field label="Arabic name"><input dir="rtl" lang="ar" maxLength={80} value={v.name_ar} onInput={put('name_ar')} /></Field>
      <div class="two"><Field label="Length, m"><input type="number" min={1} max={2000} step="any" value={v.l} onInput={put('l')} /></Field><Field label="Width, m"><input type="number" min={1} max={2000} step="any" value={v.w} onInput={put('w')} /></Field><Field label="Height, m"><input type="number" min={1} max={1000} step="any" value={v.height} onInput={put('height')} /></Field><Field label="Rotation, degrees"><input type="number" min={-360} max={360} step="any" value={v.rot} onInput={put('rot')} /></Field></div></>}
  </Draft>;
}
function SignForm({ point, edge, save, cancel }: { point: [number, number] | null; edge: Edge | null; save: (c: CorrectionInput) => Promise<unknown>; cancel: () => void }) {
  const [v, setV] = useState({ action: 'place', kind: 'speed_limit', value: '', heading: '0', to: '' }), put = (k: string) => (e: any) => setV(q => ({ ...q, [k]: e.currentTarget.value }));
  return <Draft title="Place road sign" save={save} cancel={cancel} build={() => !point ? 'Click the map to choose the position.' : { op: 'sign', near: lonLat(...point), ...(edge ? { src: edge.src } : {}), sign: { action: v.action as 'place', kind: v.kind as 'stop', ...(v.value.trim() ? { value: v.value.trim() } : {}), heading: numberOr(v.heading) }, ...(v.kind === 'direction' && v.to.trim() ? { to_src: v.to.trim() } : {}) }}>
    <Where point={point} />{edge && <p class="muted">Linked to {edge.src}</p>}
    {!['direction', 'stop', 'give_way'].includes(v.kind) && <p class="warn">The map file and this page show this sign. The game does not draw it yet.{v.kind === 'speed_limit' && ' To change the limit of the road, use Edit values.'}</p>}
    <div class="two"><Field label="Action"><select value={v.action} onChange={put('action')}><option value="place">Add</option><option value="remove">Remove</option></select></Field><Field label="Sign"><select value={v.kind} onChange={put('kind')}>{SIGN_KINDS.map(k => <option value={k}>{k.replace(/_/g, ' ')}</option>)}</select></Field>
      <Field label="Text or number"><input maxLength={120} value={v.value} onInput={put('value')} /></Field><Field label="Faces, degrees" hint="The side drivers see. 0 is north, 90 is east. A sign for northbound traffic faces 180."><input type="number" min={0} max={360} value={v.heading} onInput={put('heading')} /></Field></div>
    {v.kind === 'direction' && <Field label="Points to, way id" hint="The road that the sign leads into, for example w97819562. Separate the names in the text with semicolons."><input maxLength={120} value={v.to} onInput={put('to')} /></Field>}
  </Draft>;
}

/** Map cut-out for one correction, with the road as it is today. */
export function SpotMap(p: { o: Override; onEdge?: (e: Edge | null) => void }) { return p.o.body.near ? <Spot {...p} at={toWorld(...p.o.body.near)} /> : <p class="muted">This correction covers a whole way and has no point.</p>; }
function Spot({ o, onEdge, at }: { o: Override; onEdge?: (e: Edge | null) => void; at: [number, number] }) {
  const { canvas } = useMap({ x: at[0], y: at[1], scale: 2.6 }, m => {
    const find = (src: string | undefined, near: [number, number] | undefined) => { if (!src || !near) return null; const p = toWorld(...near); let best: Edge | null = null, d = Infinity; for (const e of m.world.edges.values()) if (sameWay(e.src, src)) { const q = m.world.project(e, p[0], p[1]).d; if (q < d) { d = q; best = e; } } return best; };
    m.onTile = () => { m.selected = find(o.body.src, o.body.near); m.target = find(o.body.to_src, o.body.to_near ?? o.body.near); onEdge?.(m.selected); };
    if (o.body.op === 'landmark' || o.body.op === 'sign') m.pin = at;
  });
  return <div class="spot"><canvas ref={canvas} tabIndex={0} role="application" aria-label="Map of the correction" /></div>;
}
/** Small map that returns the clicked point. Used by the missions form. */
export function PickMap({ points, onPick }: { points: { x: number; y: number; label: string }[]; onPick: (x: number, y: number, name: string) => void }) {
  const cb = useRef(onPick); cb.current = onPick; const p0 = points.find(p => p.x || p.y) ?? { x: 0, y: 0 };
  const { canvas, map } = useMap({ x: p0.x, y: p0.y, scale: .5 }, m => { m.onClick = (x, y, hits) => cb.current(Math.round(x * 10) / 10, Math.round(y * 10) / 10, hits[0] ? m.label(hits[0]) : ''); });
  useEffect(() => { const m = map.current; if (m) { m.marks = points.map((p, i) => ({ id: String(i), x: p.x, y: p.y, shape: 'circle', colour: i ? COLOURS.target : COLOURS.select, label: p.label })); m.redraw(); } }, [points]);
  return <div class="spot tall"><canvas ref={canvas} tabIndex={0} role="application" aria-label="Pick a point. Arrow keys move, Enter picks the centre." /></div>;
}
