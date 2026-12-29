import { useEffect, useState } from 'preact/hooks';
import type { Action, Settings as S } from '../../game/api';
import { useStore, useUi } from '../ctx';
import { STATIONS } from '../../game/play/stations';
import { usePlay } from '../play/use';
import { PhoneRows } from '../hud/PhoneRows';
import { fits } from '../../game/device';
import { dict, languages, type Key } from '../i18n';
import { Icon, SKY_ICON } from '../icons';
import { Bar, Btn, Empty, Field, Points, Seg, Sheet, Slide, Step, Switch, Tabs } from '../parts';
import { AccountPanel } from './Account';
import { word } from './accountText';

type Tab = 'game' | 'picture' | 'sound' | 'controls' | 'account';
const TABS: Tab[] = ['game', 'picture', 'sound', 'controls', 'account'];
const ACTIONS: Action[] = ['throttle', 'brake', 'left', 'right', 'handbrake', 'indicatorLeft', 'indicatorRight', 'hazard', 'lights', 'highBeam', 'wipers', 'horn', 'seatbelt', 'camera', 'zoomIn', 'zoomOut', 'lookBack', 'mirrorLeft', 'mirrorRight', 'gearP', 'gearR', 'gearN', 'gearD', 'gearUp', 'gearDown', 'radioPrev', 'radioNext', 'map', 'reset', 'pause', 'door', 'run'];

/** Names for key codes that read badly as they are. */
export const keyName = (code: string) => code.replace(/^(Key|Digit)/, '').replace('Arrow', '').replace(/(Left|Right)$/, (m, _p, at) => at ? ` ${m}` : m).replace('Control', 'Ctrl').trim();

export function Settings() {
  const { api, tr, tab } = useUi(), [view, setView] = useState<Tab>(TABS.includes(tab as Tab) ? tab as Tab : tab ? 'account' : 'game'), Panel = { game: Game, picture: Picture, sound: Sound, controls: Controls, account: Account }[view];
  return <Sheet wide title="settings" side={<Tabs label={tr('settings')} value={view} onPick={setView} items={TABS.map(id => ({ id, label: tr(`s_${id}`) }))} />}><div class={`sets sets-${view}`}><Panel s={useStore(api.settings)} set={p => api.settings.patch(p)} /></div></Sheet>;
}
/** Rows that belong together, under one heading. */
const Group = ({ title, children }: { title?: string; children: preact.ComponentChildren }) => <section class="set">{title && <h2>{title}</h2>}{children}</section>;
interface P { s: S; set: (p: Partial<S>) => void }

/** Leaving the story, or a new look. Shown while a story runs. */
function StoryRows() {
  const { api, tr, open } = useUi(), v = useStore(api.story.view), driving = !!api.activeRoute.value || !!api.hud.yard, [ask, setAsk] = useState(false); if (!v.state || driving) return null;
  return <div class="acts"><Btn ic="user" onClick={() => api.openLook()}>{tr('st_look')}</Btn>
    {ask ? <div class="problem"><p>{tr('st_skip_ask')}</p><div class="acts"><Btn look="danger" onClick={() => { api.story.skip(); setAsk(false); open('menu'); }}>{tr('st_skip_do')}</Btn><Btn look="quiet" onClick={() => setAsk(false)}>{tr('cancel')}</Btn></div></div> : <Btn look="quiet" ic="exit" onClick={() => setAsk(true)}>{tr('st_skip')}</Btn>}</div>;
}

/** Options from a union, labelled by a key prefix. */
function useOptions() { const { tr } = useUi(); return <T extends string | number>(ids: readonly T[], prefix: string) => ids.map(id => ({ id, label: tr(`${prefix}_${id}` as Key) })); }

function Game({ s, set }: P) {
  const { w } = usePlay(), { tr, fmt } = useUi(), opts = useOptions();
  return <>
    <Group>
      <Field label={tr('s_lang')} stack><Seg label={tr('s_lang')} value={s.lang} onPick={lang => set({ lang })} items={languages.map(id => ({ id, label: dict(id).name }))} /></Field>
      <StoryRows />
    </Group>
    <Group title={tr('s_world')}>
      <Field label={tr('s_flow')} hint={tr('s_flow_d')} stack><Seg label={tr('s_flow')} value={s.timeFlow ? 'moves' : 'fixed'} onPick={v => set({ timeFlow: v === 'moves' })} items={opts(['moves', 'fixed'] as const, 'flow')} /></Field>
      {!s.timeFlow && <Slide label={tr('s_time')} value={s.time} min={0} max={23.75} step={.25} show={fmt.clock(s.time * 3600)} onPick={time => set({ time })} />}
      <Field label={tr('s_weather')} hint={tr('s_weather_d')}><Step label={tr('s_weather')} value={s.weather} onPick={weather => set({ weather })} items={opts(['auto', 'clear', 'clouds', 'overcast', 'drizzle', 'rain', 'storm', 'haze', 'fog', 'dust', 'sandstorm'] as const, 'weather').map(o => ({ ...o, ic: o.id === 'auto' ? 'restart' as const : SKY_ICON[o.id] }))} /></Field>
      <Field label={tr('s_density')} stack><Seg label={tr('s_density')} value={s.density} onPick={density => set({ density })} items={opts(['empty', 'light', 'normal', 'peak', 'jam'] as const, 'density')} /></Field>
      <Field label={tr('s_police')} hint={tr('s_police_d')} stack><Seg label={tr('s_police')} value={s.police} onPick={police => set({ police })} items={opts(['on', 'calm', 'off'] as const, 'police')} /></Field>
    </Group>
    <Group title={tr('s_help')}>
      <Field label={tr('s_coach')} stack><Seg label={tr('s_coach')} value={s.coach} onPick={coach => set({ coach })} items={opts(['full', 'errors', 'off'] as const, 'coach')} /></Field>
      <Switch label={w('best_show')} hint={w('best_show_d')} value={s.ghost} onPick={ghost => set({ ghost })} />
      <Field label={tr('s_gearbox')}><Seg label={tr('s_gearbox')} value={s.transmission} onPick={transmission => set({ transmission })} items={opts(['auto', 'manual'] as const, 'gear')} /></Field>
      {s.transmission === 'auto' && <Switch label={tr('s_hold_reverse')} hint={tr('s_hold_reverse_d')} value={s.holdReverse} onPick={holdReverse => set({ holdReverse })} />}
      <Switch label={tr('s_abs')} value={s.assists.abs} onPick={abs => set({ assists: { ...s.assists, abs } })} />
      <Switch label={tr('s_tc')} value={s.assists.tc} onPick={tc => set({ assists: { ...s.assists, tc } })} />
      <Switch label={tr('s_steer_assist')} value={s.assists.steer} onPick={steer => set({ assists: { ...s.assists, steer } })} />
    </Group>
  </>;
}

/** What the game draws now, in pixels. */
function Drawn() {
  const { api, tr } = useUi(), d = useStore(api.drawn), size = (w: number, h: number) => `\u2066${w} × ${h}\u2069`; return <>{tr(d.w < d.cw ? 's_res_sharp' : 's_res_draws', { d: size(d.w, d.h), c: size(d.cw, d.ch) })}</>;
}
function Picture({ s, set }: P) {
  const { tr, fmt, device, hands } = useUi(), { large } = fits(device, hands), opts = useOptions(), pct = (n: number) => `${fmt.num(n * 100)}%`;
  return <>
    <Group>
      <Field label={tr('s_quality')} stack><Seg label={tr('s_quality')} value={s.quality} onPick={quality => set({ quality })} items={opts(['auto', 'low', 'medium', 'high', 'ultra'] as const, 'quality')} /></Field>
      <Field label={tr('s_res')} hint={<Drawn />} stack><Seg label={tr('s_res')} value={s.resolution} onPick={resolution => set({ resolution })} items={opts((['auto', 1080, 1440, 2160, 'native'] as const).filter(r => large || r !== 1440 && r !== 2160 || r === s.resolution), 'res')} /></Field>
      <Field label={tr('s_fps')}><Seg label={tr('s_fps')} value={s.fpsCap} onPick={fpsCap => set({ fpsCap })} items={opts([30, 60, 0] as const, 'fps')} /></Field>
    </Group>
    <Group title={tr('s_screen')}>
      <Field label={tr('s_camera')} stack><Seg label={tr('s_camera')} value={s.camera} onPick={camera => { set({ camera }); }} items={opts(['cockpit', 'chase', 'bonnet', 'bumper', 'top'] as const, 'cam')} /></Field>
      <Field label={tr('s_minimap')}><Seg label={tr('s_minimap')} value={s.minimap} onPick={minimap => set({ minimap })} items={opts(['heading', 'north'] as const, 'minimap')} /></Field>
      <Switch label={tr('s_way_line')} value={s.wayLine} onPick={wayLine => set({ wayLine })} />
      <Switch label={tr('s_mirror_dip')} value={s.mirrorDip} onPick={mirrorDip => set({ mirrorDip })} />
    </Group>
    <Group title={tr('s_see')}>
      <Slide label={tr('s_text')} value={s.textScale} min={.85} max={1.4} step={.05} show={pct(s.textScale)} onPick={textScale => set({ textScale })} />
      <Switch label={tr('s_contrast')} value={s.highContrast} onPick={highContrast => set({ highContrast })} />
      <Switch label={tr('s_cb')} hint={tr('s_cb_d')} value={s.colourblind} onPick={colourblind => set({ colourblind })} />
      <Switch label={tr('s_motion')} value={s.reduceMotion} onPick={reduceMotion => set({ reduceMotion })} />
    </Group>
  </>;
}

function Sound({ s, set }: P) {
  const { w } = usePlay(), { tr, fmt } = useUi(), opts = useOptions(), pct = (n: number) => `${fmt.num(n * 100)}%`;
  return <>
    <Group>
      <Slide label={tr('s_volume')} value={s.volume} min={0} max={1} step={.05} show={pct(s.volume)} onPick={volume => set({ volume })} />
      <Switch label={tr('s_voice')} value={s.voice} onPick={voice => set({ voice })} />
      {s.voice && <Switch label={tr('s_device_voice')} hint={tr('s_device_voice_d')} value={!!s.deviceVoice} onPick={deviceVoice => set({ deviceVoice })} />}
      <Switch label={tr('s_calm')} hint={tr('s_calm_d')} value={!!s.calmStreets} onPick={calmStreets => set({ calmStreets })} />
      <Field label={tr('s_sensors')} stack><Seg label={tr('s_sensors')} value={s.sensors} onPick={sensors => set({ sensors })} items={opts(['sound', 'picture', 'off'] as const, 'sensors')} /></Field>
    </Group>
    <Group>
      <Field label={w('radio')} hint={w('r_made')} stack><Seg label={w('radio')} value={s.radio} onPick={radio => set({ radio })} items={STATIONS.map(id => ({ id, label: w(id === 'off' ? 'r_none' : `st_${id}`) }))} /></Field>
      <Slide label={tr('s_music')} value={s.music} min={0} max={1} step={.05} show={pct(s.music)} onPick={music => set({ music })} />
    </Group>
  </>;
}

function Controls({ s, set }: P) {
  const { tr, fmt, toast, device, hands } = useUi(), opts = useOptions(), fit = fits(device, hands), [wait, setWait] = useState<Action | null>(null);
  useEffect(() => {
    if (!wait) return;
    const take = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopImmediatePropagation(); setWait(null); if (e.code === 'Escape' && wait !== 'pause') return;
      const from = ACTIONS.find(a => a !== wait && s.keys[a].includes(e.code)), keys = { ...s.keys, [wait]: [e.code] };
      if (from) { keys[from] = s.keys[from].filter(k => k !== e.code); toast(tr('key_used', { key: keyName(e.code), action: tr(`act_${from}`) })); }
      set({ keys });
    };
    addEventListener('keydown', take, true); return () => removeEventListener('keydown', take, true);
  }, [wait, s.keys]);
  return <>
    <Group>
    {fit.inputs.length > 2 && <Field label={tr('s_input')} stack><Seg label={tr('s_input')} value={fit.inputs.includes(s.input) ? s.input : 'auto'} onPick={input => set({ input })} items={opts(fit.inputs, 'input')} /></Field>}
    {fit.touch && <PhoneRows s={s} set={set} />}
    <Slide label={tr('s_sens')} value={s.steerSensitivity} min={.3} max={2} step={.05} show={`${fmt.num(s.steerSensitivity * 100)}%`} onPick={steerSensitivity => set({ steerSensitivity })} />
    {fit.pad && <Slide label={tr('s_dead')} value={s.steerDeadzone} min={0} max={.3} step={.01} show={`${fmt.num(s.steerDeadzone * 100)}%`} onPick={steerDeadzone => set({ steerDeadzone })} />}
    {fit.touch && <><Slide label={tr('s_scale')} value={s.touchScale} min={.8} max={1.4} step={.05} show={`${fmt.num(s.touchScale * 100)}%`} onPick={touchScale => set({ touchScale })} />
    <Switch label={tr('s_swap')} value={s.touchSwap} onPick={touchSwap => set({ touchSwap })} /></>}
    </Group>
    {fit.pad && <Group title={tr('input_gamepad')}><p class="hint">{tr('s_pad_gear')}</p></Group>}
    {fit.keys && <Group title={tr('s_keys')}><p class="hint">{tr('s_keys_d')}</p>
    <ul class="keys">{ACTIONS.map(a => <li key={a}><button aria-pressed={wait === a} onClick={() => setWait(wait === a ? null : a)}><span>{tr(a === 'handbrake' ? 'act_space' : `act_${a}`)}</span>{wait === a ? <em>{tr('press_key')}</em> : <span class="caps" dir="ltr">{s.keys[a].map(k => <kbd key={k}>{keyName(k)}</kbd>)}</span>}</button></li>)}</ul></Group>}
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
    <Group title={tr('s_data')}><Data /></Group>
  </>;
}

const REPORTS = ['road', 'lanes', 'speed', 'turn', 'name'] as const;
function Data() {
  const { api, tr, tx, toast } = useUi(), m = api.manifest, [kind, setKind] = useState<typeof REPORTS[number]>('road'), [note, setNote] = useState('');
  return <div class="data"><p>{tr('d_notice')}</p><p dir="ltr">{tr('attribution')}</p><p dir="ltr">People: <a href="./assets/models/cast/LICENSE.txt" target="_blank" rel="noreferrer">Microsoft Rocketbox, MIT, © 2020 Microsoft</a></p><p class="hint">{tr('d_voices')}</p>
    {m ? <><p class="hint">{tr('d_version', { v: m.map_version })}</p><h2>{tr('d_known')}</h2><Points ic="info" items={m.known.map(tx)} /><h2>{tr('d_sources')}</h2><dl class="sources">{m.sources.map(s => <div key={s.name}><dt>{s.name}</dt><dd dir="ltr">{s.version}</dd><dd dir="ltr">{s.licence}</dd></div>)}</dl></> : <p class="hint">{tr('d_no_manifest')}</p>}
    <h2>{tr('report')}</h2><p class="hint">{tr('rep_d')}</p>
    <form class="account" onSubmit={e => { e.preventDefault(); api.reportMapError(kind, note.trim()); setNote(''); toast(tr('rep_done')); }}><Seg label={tr('rep_kind')} value={kind} onPick={setKind} items={REPORTS.map(id => ({ id, label: tr(`rep_${id}`) }))} /><label>{tr('rep_note')}<textarea required rows={3} maxLength={400} value={note} onInput={e => setNote(e.currentTarget.value)} /></label><div class="acts"><Btn look="go" type="submit">{tr('rep_send')}</Btn></div></form>
  </div>;
}
