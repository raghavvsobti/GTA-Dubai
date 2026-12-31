import '../css/settings.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Action, Settings as S } from '../../game/api';
import { fits } from '../../game/device';
import { lookOf } from '../../game/look';
import { STATIONS } from '../../game/play/stations';
import { KEYS } from '../../game/save';
import { useStore, useUi } from '../ctx';
import { PhoneRows, SteerRow } from '../hud/PhoneRows';
import { dict, languages, type Key } from '../i18n';
import { Icon, SKY_ICON } from '../icons';
import { assign, capName, capsOf, KEY_GROUPS, sameKeys, type KeyGroup } from '../keys';
import { Bar, Btn, Empty, Field, Pic, Points, Seg, Slide, Step, Switch, Tabs } from '../parts';
import { usePlay } from '../play/use';
import { yw } from '../explore/words';
import { Face } from '../story/Face';
import { AccountPanel } from './Account';
import { word } from './accountText';
import { sw } from './setWords';

type Tab = 'most' | 'picture' | 'sound' | 'controls' | 'game' | 'account';
const TABS: Tab[] = ['most', 'picture', 'sound', 'controls', 'game', 'account'];

/** Settings: the parts as words at the side, one line for each setting, and the city or the drive stays in sight beside them. */
export function Settings() {
  const { api, tr, tab, lang, back } = useUi(), [view, setView] = useState<Tab>(TABS.includes(tab as Tab) ? tab as Tab : tab ? 'account' : 'most'), Panel = { most: Most, picture: Picture, sound: Sound, controls: Controls, game: Game, account: Account }[view];
  const page = useRef<HTMLElement>(null); /* upright the parts are a line that slides */ useEffect(() => { page.current?.querySelector?.('.tabs [aria-current]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' }); }, [view]);
  return <main ref={page} class="set-page" data-drive={api.parked}><header><button type="button" class="tool" aria-label={tr('back')} data-back onClick={back}><Icon n="back" flip /></button><h1>{tr('settings')}</h1></header>
    <Tabs label={tr('settings')} value={view} first onPick={setView} items={TABS.map(id => ({ id, label: id === 'most' ? sw('most', lang) : id === 'account' ? yw('account', lang) : tr(`s_${id}`) }))} />
    <div class={`sets sets-${view}`} key={view}><Panel s={useStore(api.settings)} set={p => api.settings.patch(p)} /></div>
    {api.parked && <Btn look="go" ic="play" class="set-go" onClick={() => api.resume()}>{tr('resume')}</Btn>}</main>;
}
/** Rows that belong together, under one heading. */
const Group = ({ title, children }: { title?: string; children: preact.ComponentChildren }) => <section class="set">{title && <h2>{title}</h2>}{children}</section>;
/** What is rarely needed waits behind one word. */
function More({ title, children }: { title?: string; children: preact.ComponentChildren }) {
  const { lang } = useUi(), [on, set] = useState(false);
  return <section class="set set-more"><button type="button" class="set-open" aria-expanded={on} onClick={() => set(!on)}><b>{title ?? sw(on ? 'less' : 'more', lang)}</b><Icon n="down" size={20} /></button>{on && children}</section>;
}
interface P { s: S; set: (p: Partial<S>) => void }

/** Options from a union, labelled by a key prefix. */
function useOptions() { const { tr } = useUi(); return <T extends string | number>(ids: readonly T[], prefix: string) => ids.map(id => ({ id, label: tr(`${prefix}_${id}` as Key) })); }

// Rows that stand in two places: among the most used, and where one looks for them.
const shot = (q: string) => `./assets/settings/${q}.webp`;
/** The same street in every quality, taken from the game. */
function Graphics({ s, set }: P) {
  const { tr, lang } = useUi(), opts = useOptions();
  return <div class="set-gfx"><div class="field-label" id="set-gfx">{tr('s_quality')}<small role="status">{sw(`q_${s.quality}`, lang)}</small></div>
    <div role="radiogroup" aria-labelledby="set-gfx">{opts(['auto', 'low', 'medium', 'high', 'ultra'] as const, 'quality').map(({ id: q, label }) => <button key={q} type="button" role="radio" aria-checked={q === s.quality} onClick={() => set({ quality: q })}>{q === 'auto' ? <span class="set-half"><Pic src={shot('low')} /><Pic src={shot('ultra')} /></span> : <Pic src={shot(q)} />}<b>{label}</b></button>)}</div></div>;
}
function Camera({ s, set }: P) { const { tr } = useUi(), opts = useOptions(); return <Field label={tr('s_camera')}><Step label={tr('s_camera')} value={s.camera} onPick={camera => set({ camera })} items={opts(['cockpit', 'chase', 'bonnet', 'bumper', 'top'] as const, 'cam')} /></Field>; }
function Language({ s, set }: P) { const { tr } = useUi(); return <Field label={tr('s_lang')}><Seg label={tr('s_lang')} value={s.lang} onPick={lang => set({ lang })} items={languages.map(id => ({ id, label: dict(id).name }))} /></Field>; }
function Volume({ s, set }: P) { const { tr, fmt } = useUi(); return <Slide label={tr('s_volume')} value={s.volume} min={0} max={1} step={.05} show={`${fmt.num(s.volume * 100)}%`} onPick={volume => set({ volume })} />; }
function Sharp({ s, set }: P) { const { tr, fmt } = useUi(); return <Slide label={tr('s_sens')} value={s.steerSensitivity} min={.3} max={2} step={.05} show={`${fmt.num(s.steerSensitivity * 100)}%`} onPick={steerSensitivity => set({ steerSensitivity })} />; }
/** The way to the figure. It ends a drive, so it waits until the drive is over. */
function LookRow() {
  const { api, lang } = useUi(), p = useStore(api.profile), wait = api.parked;
  return <button type="button" class="field set-look" disabled={wait} onClick={() => api.openLook()}><Face who="hero" look={lookOf(p)} size={2.75} /><span class="field-label">{sw('look', lang)}{wait && <small>{sw('look_later', lang)}</small>}</span>{!wait && <Icon n="chevron" flip />}</button>;
}

function Most(p: P) {
  const { device, hands } = useUi(), touch = fits(device, hands).touch;
  return <Group>{touch && <SteerRow {...p} />}<Graphics {...p} /><Volume {...p} /><Camera {...p} /><Language {...p} />{!touch && <Sharp {...p} />}<LookRow /></Group>;
}

/** Leaving the story. Shown while a story runs. */
function Leave() {
  const { api, tr, open } = useUi(), v = useStore(api.story.view), [ask, setAsk] = useState(false); if (!v.state || api.parked) return null;
  return <Group title={tr('m_story')}>{ask ? <div class="problem"><p>{tr('st_skip_ask')}</p><div class="acts"><Btn look="danger" onClick={() => { api.story.skip(); setAsk(false); open('menu'); }}>{tr('st_skip_do')}</Btn><Btn look="quiet" onClick={() => setAsk(false)}>{tr('cancel')}</Btn></div></div> : <Btn ic="exit" onClick={() => setAsk(true)}>{tr('st_skip')}</Btn>}</Group>;
}

function Game({ s, set }: P) {
  const { w } = usePlay(), { tr, fmt, lang } = useUi(), opts = useOptions();
  return <>
    <Group title={tr('s_world')}>
      <Field label={tr('s_weather')} hint={sw('sky_d', lang)}><Step label={tr('s_weather')} value={s.weather} onPick={weather => set({ weather })} items={opts(['auto', 'clear', 'clouds', 'overcast', 'drizzle', 'rain', 'storm', 'haze', 'fog', 'dust', 'sandstorm'] as const, 'weather').map(o => ({ ...o, ic: o.id === 'auto' ? undefined : SKY_ICON[o.id] }))} /></Field>
      <Field label={tr('s_flow')} hint={s.timeFlow ? tr('s_flow_d') : undefined}><Seg label={tr('s_flow')} value={s.timeFlow ? 'moves' : 'fixed'} onPick={v => set({ timeFlow: v === 'moves' })} items={opts(['moves', 'fixed'] as const, 'flow')} /></Field>
      {!s.timeFlow && <Slide label={tr('s_time')} value={s.time} min={0} max={23.75} step={.25} show={fmt.clock(s.time * 3600)} onPick={time => set({ time })} />}
      <Field label={tr('s_density')}><Step label={tr('s_density')} value={s.density} onPick={density => set({ density })} items={opts(['empty', 'light', 'normal', 'peak', 'jam'] as const, 'density')} /></Field>
      <Field label={tr('s_police')} hint={tr('s_police_d')}><Seg label={tr('s_police')} value={s.police} onPick={police => set({ police })} items={opts(['on', 'calm', 'off'] as const, 'police')} /></Field>
    </Group>
    <Group title={tr('s_help')}>
      <Field label={tr('s_coach')}><Seg label={tr('s_coach')} value={s.coach} onPick={coach => set({ coach })} items={opts(['full', 'errors', 'off'] as const, 'coach')} /></Field>
      <Field label={sw('handling', lang)} hint={sw('handling_d', lang)}>
        <Seg label={sw('handling', lang)} value={s.steeringMode}
          onPick={steeringMode => set({ steeringMode, assists: { ...s.assists, simulation: steeringMode === 'simulation' } })}
          items={(['arcade', 'balanced', 'simulation'] as const).map(id => ({ id, label: sw(id, lang) }))} />
      </Field>
      <Switch label={sw('laneAssist', lang)} value={s.laneAssist} onPick={laneAssist => set({ laneAssist })} />
      <Switch label={tr('s_steer_assist')} value={s.assists.steer} onPick={steer => set({ assists: { ...s.assists, steer } })} />
      <Switch label={tr('s_way_line')} value={s.wayLine} onPick={wayLine => set({ wayLine })} />
      <Switch label={w('best_show')} hint={sw('best_d', lang)} value={s.ghost} onPick={ghost => set({ ghost })} />
    </Group>
    <More>
      <Switch label={tr('s_abs')} value={s.assists.abs} onPick={abs => set({ assists: { ...s.assists, abs } })} />
      <Switch label={tr('s_tc')} value={s.assists.tc} onPick={tc => set({ assists: { ...s.assists, tc } })} />
    </More>
    <Leave />
  </>;
}

/** What the game draws now, in pixels. */
function Drawn() {
  const { api, tr } = useUi(), d = useStore(api.drawn), size = (w: number, h: number) => `\u2066${w} × ${h}\u2069`; return <>{tr(d.w < d.cw ? 's_res_sharp' : 's_res_draws', { d: size(d.w, d.h), c: size(d.cw, d.ch) })}</>;
}
function Picture({ s, set }: P) {
  const { tr, fmt, device, hands } = useUi(), { large } = fits(device, hands), opts = useOptions();
  return <>
    <Group><Graphics s={s} set={set} /><Camera s={s} set={set} />
      <Field label={tr('s_minimap')}><Seg label={tr('s_minimap')} value={s.minimap} onPick={minimap => set({ minimap })} items={opts(['heading', 'north'] as const, 'minimap')} /></Field>
    </Group>
    <Group title={tr('s_see')}>
      <Slide label={tr('s_text')} value={s.textScale} min={.85} max={1.4} step={.05} show={`${fmt.num(s.textScale * 100)}%`} onPick={textScale => set({ textScale })} />
      <Switch label={tr('s_contrast')} value={s.highContrast} onPick={highContrast => set({ highContrast })} />
      <Switch label={tr('s_cb')} hint={tr('s_cb_d')} value={s.colourblind} onPick={colourblind => set({ colourblind })} />
      <Switch label={tr('s_motion')} value={s.reduceMotion} onPick={reduceMotion => set({ reduceMotion })} />
    </Group>
    <More>
      <Field label={tr('s_res')} hint={<Drawn />}><Step label={tr('s_res')} value={s.resolution} onPick={resolution => set({ resolution })} items={opts((['auto', 1080, 1440, 2160, 'native'] as const).filter(r => large || r !== 1440 && r !== 2160 || r === s.resolution), 'res')} /></Field>
      <Field label={tr('s_fps')}><Seg label={tr('s_fps')} value={s.fpsCap} onPick={fpsCap => set({ fpsCap })} items={opts([30, 60, 0] as const, 'fps')} /></Field>
      <Switch label={tr('s_mirror_dip')} value={s.mirrorDip} onPick={mirrorDip => set({ mirrorDip })} />
    </More>
  </>;
}

function Sound({ s, set }: P) {
  const { w } = usePlay(), { tr, fmt, lang } = useUi(), opts = useOptions();
  return <>
    <Group><Volume s={s} set={set} />
      <Slide label={tr('s_music')} value={s.music} min={0} max={1} step={.05} show={`${fmt.num(s.music * 100)}%`} onPick={music => set({ music })} />
      <Field label={w('radio')} hint={w('r_made')}><Step label={w('radio')} value={s.radio} onPick={radio => set({ radio })} items={STATIONS.map(id => ({ id, label: w(id === 'off' ? 'r_none' : `st_${id}`) }))} /></Field>
      <Switch label={tr('s_voice')} value={s.voice} onPick={voice => set({ voice })} />
      <Switch label={tr('s_calm')} hint={tr('s_calm_d')} value={!!s.calmStreets} onPick={calmStreets => set({ calmStreets })} />
    </Group>
    <More>
      {s.voice && <Switch label={tr('s_device_voice')} hint={sw('voice_d', lang)} value={!!s.deviceVoice} onPick={deviceVoice => set({ deviceVoice })} />}
      <Field label={tr('s_sensors')}><Seg label={tr('s_sensors')} value={s.sensors} onPick={sensors => set({ sensors })} items={opts(['sound', 'picture', 'off'] as const, 'sensors')} /></Field>
    </More>
  </>;
}

/** The keys as they are printed, in four groups. A key that was taken from another action is named under the new one, and an action without a key says so. */
function KeyTable({ s, set }: P) {
  const { tr, lang } = useUi(), [wait, setWait] = useState<Action | null>(null), [moved, setMoved] = useState<{ to: Action; from: Action; code: string } | null>(null), name = (a: Action) => tr(a === 'handbrake' ? 'act_space' : `act_${a}`);
  useEffect(() => {
    if (!wait) return;
    const take = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopImmediatePropagation(); setWait(null); if (e.code === 'Escape' && wait !== 'pause') return;
      const r = assign(s.keys, wait, e.code); setMoved(r.from && { to: wait, from: r.from, code: e.code }); set({ keys: r.keys });
    };
    addEventListener('keydown', take, true); return () => removeEventListener('keydown', take, true);
  }, [wait, s.keys]);
  return <Group title={tr('s_keys')}><p class="hint">{tr('s_keys_d')}</p><div class="set-keys">{(Object.keys(KEY_GROUPS) as KeyGroup[]).map(g => <section key={g}><h3>{sw(`k_${g}`, lang)}</h3><ul>{KEY_GROUPS[g].map(a => { const caps = capsOf(s.keys[a]), on = wait === a, took = moved?.to === a ? tr('key_used', { key: capName(moved.code), action: name(moved.from) }) : ''; return <li key={a}>
    <button type="button" aria-pressed={on} onClick={() => setWait(on ? null : a)}><span>{name(a)}{took && <small role="status">{took}</small>}</span>{on ? <em>{tr('press_key')}</em> : caps.length ? <span class="caps" dir="ltr">{caps.map(k => <kbd key={k}>{k}</kbd>)}</span> : <em class="set-none"><Icon n="info" size={18} />{sw('k_none', lang)}</em>}</button></li>; })}</ul></section>)}</div>
    {!sameKeys(s.keys, KEYS) && <Btn ic="restart" onClick={() => { setMoved(null); set({ keys: structuredClone(KEYS) }); }}>{sw('k_reset', lang)}</Btn>}</Group>;
}
/** What the buttons of a controller do. They are fixed. */
const PAD: [Key, string[]][] = [['act_reverse', ['B']], ['act_gearP', ['A', 'B']], ['act_door', ['Y']], ['act_handbrake', ['RB']], ['act_horn', ['LS']]];

function Controls({ s, set }: P) {
  const { tr, fmt, device, hands, lang } = useUi(), opts = useOptions(), fit = fits(device, hands), pct = (n: number) => `${fmt.num(n * 100)}%`;
  return <>
    <Group>
      {fit.inputs.length > 2 && <Field label={tr('s_input')}><Step label={tr('s_input')} value={fit.inputs.includes(s.input) ? s.input : 'auto'} onPick={input => set({ input })} items={opts(fit.inputs, 'input')} /></Field>}
      {fit.touch && <PhoneRows s={s} set={set} />}
      <Sharp s={s} set={set} />
      <p>{sw('driveMenu', lang)}</p>
      <Field label={tr('s_gearbox')}><Seg label={tr('s_gearbox')} value={s.transmission} onPick={transmission => set({ transmission })} items={opts(['auto', 'manual'] as const, 'gear')} /></Field>
      {fit.touch && <><Slide label={tr('s_scale')} value={s.touchScale} min={.8} max={1.4} step={.05} show={pct(s.touchScale)} onPick={touchScale => set({ touchScale })} /><Switch label={tr('s_swap')} value={s.touchSwap} onPick={touchSwap => set({ touchSwap })} /></>}
    </Group>
    {(s.transmission === 'auto' || fit.pad) && <More>
      {s.transmission === 'auto' && <Switch label={tr('s_hold_reverse')} hint={tr('s_hold_reverse_d')} value={s.holdReverse} onPick={holdReverse => set({ holdReverse })} />}
      {fit.pad && <Slide label={tr('s_dead')} value={s.steerDeadzone} min={0} max={.3} step={.01} show={pct(s.steerDeadzone)} onPick={steerDeadzone => set({ steerDeadzone })} />}
    </More>}
    {fit.pad && <Group title={tr('input_gamepad')}><ul class="set-pad">{PAD.map(([k, caps]) => <li key={k}><span>{tr(k)}</span><span class="caps" dir="ltr">{caps.map((c, i) => <>{i > 0 && <i>+</i>}<kbd key={c}>{c}</kbd></>)}</span></li>)}</ul></Group>}
    {fit.keys && <KeyTable s={s} set={set} />}
  </>;
}

function Offline() {
  const { api, tr, tx, fmt, toast } = useUi(), regions = useStore(api.offline.regions), [busy, setBusy] = useState<string[]>([]);
  const run = (id: string, job: Promise<void>) => { setBusy(b => [...b, id]); job.catch(e => { console.error(e); toast(tr('off_fail')); }).finally(() => setBusy(b => b.filter(x => x !== id))); };
  if (!regions.length) return <Empty ic="download">{tr('off_none')}</Empty>;
  return <><p class="hint">{tr('off_d')}</p><div class="rows">{regions.map(r => { const pct = Math.round(r.have / Math.max(1, r.tiles) * 100), full = r.have >= r.tiles; return <div key={r.id} class="row region">
    <span class="row-main"><b>{tx(r.name)}</b><small>{fmt.list([tr('u_mb', { n: fmt.num(r.mb, r.mb < 10 ? 1 : 0) }), full ? tr('off_have') : r.have ? tr('off_part', { n: pct }) : ''].filter(Boolean))}</small>{r.have > 0 && !full && <Bar value={pct} />}</span>
    {full ? <Btn look="quiet" ic="trash" disabled={busy.includes(r.id)} onClick={() => run(r.id, api.offline.remove(r.id))}>{tr('remove')}</Btn> : <Btn ic="download" disabled={busy.includes(r.id)} onClick={() => run(r.id, api.offline.download(r.id))}>{tr('off_get')}</Btn>}
  </div>; })}</div></>;
}

function Account() {
  const { api, tr, toast, lang } = useUi(), mine = useStore(api.sync.state).mode === 'account', [ask, setAsk] = useState(false);
  const save = () => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([api.exportSave()], { type: 'application/json' })); a.href = url; a.download = 'drive-dubai-save.json'; a.click(); URL.revokeObjectURL(url); toast(tr('save_done')); };
  const load = async (e: Event & { currentTarget: HTMLInputElement }) => { const input = e.currentTarget, f = input.files?.[0]; if (f) toast(tr(api.importSave(await f.text()) ? 'import_ok' : 'import_bad')); input.value = ''; };
  return <>
    <Group><AccountPanel /></Group>
    <Group title={tr('s_offline')}><Offline /></Group>
    <Group>
    <div class="acts save-acts"><Btn ic="download" onClick={save}>{tr('save_export')}</Btn><label class="btn btn-plain"><Icon n="swap" size={20} /><span>{tr('save_import')}</span><input type="file" accept="application/json,.json" onChange={load} /></label></div>{mine && <p class="hint">{word(lang, 'import_acc')}</p>}
    {ask ? <div class="problem"><p>{mine ? word(lang, 'wipe_acc') : tr('wipe_ask')}</p><div class="acts"><Btn look="danger" onClick={() => api.wipe()}>{tr('wipe_do')}</Btn><Btn look="quiet" onClick={() => setAsk(false)}>{tr('cancel')}</Btn></div></div> : <Btn look="quiet" ic="trash" onClick={() => setAsk(true)}>{tr('wipe')}</Btn>}</Group>
    <More title={tr('s_data')}><Data /></More>
  </>;
}

const REPORTS = ['road', 'lanes', 'speed', 'turn', 'name'] as const;
function Data() {
  const { api, tr, tx, toast } = useUi(), m = api.manifest, [kind, setKind] = useState<typeof REPORTS[number]>('road'), [note, setNote] = useState('');
  return <div class="data"><p>{tr('d_notice')}</p><p dir="ltr">{tr('attribution')}</p><p dir="ltr">People: <a href="./assets/models/cast/LICENSE.txt" target="_blank" rel="noreferrer">Microsoft Rocketbox, MIT, © 2020 Microsoft</a></p><p dir="ltr">Skies: <a href="./assets/sky/LICENSE.txt" target="_blank" rel="noreferrer">Poly Haven, CC0</a></p><p class="hint">{tr('d_voices')}</p>
    {m ? <><p class="hint">{tr('d_version', { v: m.map_version })}</p><h2>{tr('d_known')}</h2><Points ic="info" items={m.known.map(tx)} /><h2>{tr('d_sources')}</h2><dl class="sources">{m.sources.map(s => <div key={s.name}><dt>{s.name}</dt><dd dir="ltr">{s.version}</dd><dd dir="ltr">{s.licence}</dd></div>)}</dl></> : <p class="hint">{tr('d_no_manifest')}</p>}
    <h2>{tr('report')}</h2><p class="hint">{tr('rep_d')}</p>
    <form class="account" onSubmit={e => { e.preventDefault(); api.reportMapError(kind, note.trim()); setNote(''); toast(tr('rep_done')); }}><Seg label={tr('rep_kind')} value={kind} onPick={setKind} items={REPORTS.map(id => ({ id, label: tr(`rep_${id}`) }))} /><label>{tr('rep_note')}<textarea required rows={3} maxLength={400} value={note} onInput={e => setNote(e.currentTarget.value)} /></label><div class="acts"><Btn look="go" type="submit">{tr('rep_send')}</Btn></div></form>
  </div>;
}
