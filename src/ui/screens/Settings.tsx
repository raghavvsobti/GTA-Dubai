import { useEffect, useState } from 'preact/hooks';
import type { Action, Settings as S } from '../../game/api';
import { useStore, useUi } from '../ctx';
import { dict, languages, type Key } from '../i18n';
import { Icon } from '../icons';
import { Bar, Btn, Empty, Field, Points, Seg, Sheet, Slide, Switch, Tabs } from '../parts';

type Tab = 'general' | 'driving' | 'controls' | 'offline' | 'account' | 'data';
const TABS: Tab[] = ['general', 'driving', 'controls', 'offline', 'account', 'data'];
const ACTIONS: Action[] = ['throttle', 'brake', 'left', 'right', 'handbrake', 'indicatorLeft', 'indicatorRight', 'hazard', 'lights', 'highBeam', 'wipers', 'horn', 'seatbelt', 'camera', 'lookBack', 'mirrorLeft', 'mirrorRight', 'gearUp', 'gearDown', 'map', 'reset', 'pause'];

/** Names for key codes that read badly as they are. */
export const keyName = (code: string) => code.replace(/^(Key|Digit)/, '').replace('Arrow', '').replace(/(Left|Right)$/, (m, _p, at) => at ? ` ${m}` : m).replace('Control', 'Ctrl').trim();

export function Settings() {
  const { api, tr, tab } = useUi(), [view, setView] = useState<Tab>(TABS.includes(tab as Tab) ? tab as Tab : 'general');
  const Panel = { general: General, driving: Driving, controls: Controls, offline: Offline, account: Account, data: Data }[view];
  return <Sheet title="settings" side={<Tabs label={tr('settings')} value={view} onPick={setView} items={TABS.map(id => ({ id, label: tr(`s_${id}`) }))} />}><Panel s={useStore(api.settings)} set={p => api.settings.patch(p)} /></Sheet>;
}
interface P { s: S; set: (p: Partial<S>) => void }

/** Options from a union, labelled by a key prefix. */
function useOptions() { const { tr } = useUi(); return <T extends string | number>(ids: readonly T[], prefix: string) => ids.map(id => ({ id, label: tr(`${prefix}_${id}` as Key) })); }

function General({ s, set }: P) {
  const { tr, fmt } = useUi(), opts = useOptions(), pct = (n: number) => `${fmt.num(n * 100)}%`;
  return <>
    <Field label={tr('s_lang')} stack><Seg label={tr('s_lang')} value={s.lang} onPick={lang => set({ lang })} items={languages.map(id => ({ id, label: dict(id).name }))} /></Field>
    <Slide label={tr('s_text')} value={s.textScale} min={.85} max={1.4} step={.05} show={pct(s.textScale)} onPick={textScale => set({ textScale })} />
    <Switch label={tr('s_contrast')} value={s.highContrast} onPick={highContrast => set({ highContrast })} />
    <Switch label={tr('s_cb')} hint={tr('s_cb_d')} value={s.colourblind} onPick={colourblind => set({ colourblind })} />
    <Switch label={tr('s_motion')} value={s.reduceMotion} onPick={reduceMotion => set({ reduceMotion })} />
    <Field label={tr('s_quality')} stack><Seg label={tr('s_quality')} value={s.quality} onPick={quality => set({ quality })} items={opts(['auto', 'low', 'medium', 'high', 'ultra'] as const, 'quality')} /></Field>
    <Field label={tr('s_fps')}><Seg label={tr('s_fps')} value={s.fpsCap} onPick={fpsCap => set({ fpsCap })} items={opts([30, 60, 0] as const, 'fps')} /></Field>
    <Switch label={tr('s_voice')} value={s.voice} onPick={voice => set({ voice })} />
    <Slide label={tr('s_volume')} value={s.volume} min={0} max={1} step={.05} show={pct(s.volume)} onPick={volume => set({ volume })} />
    <Slide label={tr('s_music')} value={s.music} min={0} max={1} step={.05} show={pct(s.music)} onPick={music => set({ music })} />
    <Field label={tr('s_units')}><span>{tr('kmh')}</span></Field>
  </>;
}

function Driving({ s, set }: P) {
  const { tr, fmt } = useUi(), opts = useOptions();
  return <>
    <Field label={tr('s_coach')} stack><Seg label={tr('s_coach')} value={s.coach} onPick={coach => set({ coach })} items={opts(['full', 'errors', 'off'] as const, 'coach')} /></Field>
    <Field label={tr('s_camera')} stack><Seg label={tr('s_camera')} value={s.camera} onPick={camera => { set({ camera }); }} items={opts(['cockpit', 'chase', 'bonnet', 'bumper', 'top'] as const, 'cam')} /></Field>
    <Field label={tr('s_gearbox')}><Seg label={tr('s_gearbox')} value={s.transmission} onPick={transmission => set({ transmission })} items={opts(['auto', 'manual'] as const, 'gear')} /></Field>
    <Field label={tr('s_minimap')}><Seg label={tr('s_minimap')} value={s.minimap} onPick={minimap => set({ minimap })} items={opts(['heading', 'north'] as const, 'minimap')} /></Field>
    <Field label={tr('s_density')} stack><Seg label={tr('s_density')} value={s.density} onPick={density => set({ density })} items={opts(['empty', 'light', 'normal', 'peak', 'jam'] as const, 'density')} /></Field>
    <Field label={tr('s_weather')} stack><Seg label={tr('s_weather')} value={s.weather} onPick={weather => set({ weather })} items={opts(['clear', 'haze', 'fog', 'rain', 'dust', 'sandstorm'] as const, 'weather')} /></Field>
    <Slide label={tr('s_time')} value={s.time} min={0} max={23.75} step={.25} show={fmt.clock(s.time * 3600)} onPick={time => set({ time })} />
    <Switch label={tr('s_flow')} value={s.timeFlow} onPick={timeFlow => set({ timeFlow })} />
    <Switch label={tr('s_abs')} value={s.assists.abs} onPick={abs => set({ assists: { ...s.assists, abs } })} />
    <Switch label={tr('s_tc')} value={s.assists.tc} onPick={tc => set({ assists: { ...s.assists, tc } })} />
    <Switch label={tr('s_steer_assist')} value={s.assists.steer} onPick={steer => set({ assists: { ...s.assists, steer } })} />
  </>;
}

function Controls({ s, set }: P) {
  const { tr, fmt, toast } = useUi(), opts = useOptions(), [wait, setWait] = useState<Action | null>(null);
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
    <Field label={tr('s_input')} stack><Seg label={tr('s_input')} value={s.input} onPick={input => set({ input })} items={opts(['auto', 'touch', 'keyboard', 'gamepad', 'wheel'] as const, 'input')} /></Field>
    <Slide label={tr('s_sens')} value={s.steerSensitivity} min={.3} max={2} step={.05} show={`${fmt.num(s.steerSensitivity * 100)}%`} onPick={steerSensitivity => set({ steerSensitivity })} />
    <Slide label={tr('s_dead')} value={s.steerDeadzone} min={0} max={.3} step={.01} show={`${fmt.num(s.steerDeadzone * 100)}%`} onPick={steerDeadzone => set({ steerDeadzone })} />
    <Field label={tr('s_touch')}><Seg label={tr('s_touch')} value={s.touchLayout} onPick={touchLayout => set({ touchLayout })} items={opts(['wheel', 'buttons', 'tilt'] as const, 'touch')} /></Field>
    {s.touchLayout === 'tilt' && <Slide label={tr('s_tilt')} value={s.tiltRange} min={10} max={60} step={1} show={tr('u_deg', { n: s.tiltRange })} onPick={tiltRange => set({ tiltRange })} />}
    <Slide label={tr('s_scale')} value={s.touchScale} min={.8} max={1.4} step={.05} show={`${fmt.num(s.touchScale * 100)}%`} onPick={touchScale => set({ touchScale })} />
    <Switch label={tr('s_swap')} value={s.touchSwap} onPick={touchSwap => set({ touchSwap })} />
    <h2>{tr('s_keys')}</h2><p class="hint">{tr('s_keys_d')}</p>
    <ul class="keys">{ACTIONS.map(a => <li key={a}><button aria-pressed={wait === a} onClick={() => setWait(wait === a ? null : a)}><span>{tr(`act_${a}`)}</span>{wait === a ? <em>{tr('press_key')}</em> : <span class="caps" dir="ltr">{s.keys[a].map(k => <kbd key={k}>{keyName(k)}</kbd>)}</span>}</button></li>)}</ul>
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

/** Server answers have a translation. Codes and network errors get one of three lines. */
const problem = (e: string): Key | null => e === 'signed_out' ? 'acc_e_signed_out' : e === 'no_server' || /fetch|network|load failed|timed? ?out|abort/i.test(e) ? 'acc_e_server' : /^[a-z_]+$/.test(e) ? 'acc_e_failed' : null;

function Account() {
  const { api, tr, tx, fmt, toast } = useUi(), sync = useStore(api.sync.state), [user, setUser] = useState(''), [pass, setPass] = useState(''), [ask, setAsk] = useState(false), fault = problem(sync.error);
  const save = () => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([api.exportSave()], { type: 'application/json' })); a.href = url; a.download = 'drive-dubai-save.json'; a.click(); URL.revokeObjectURL(url); toast(tr('save_done')); };
  const load = async (e: Event & { currentTarget: HTMLInputElement }) => { const input = e.currentTarget, f = input.files?.[0]; if (f) toast(tr(api.importSave(await f.text()) ? 'import_ok' : 'import_bad')); input.value = ''; };
  return <>
    {sync.mode === 'account' ? <section class="account"><p><b>{tr('acc_as', { user: sync.user })}</b></p><p class="hint">{sync.busy ? tr('acc_busy') : sync.last ? tr('acc_last', { when: fmt.date(sync.last) }) : tr('acc_never')}</p><div class="acts"><Btn ic="restart" disabled={sync.busy} onClick={() => void api.sync.now()}>{tr('acc_sync')}</Btn><Btn look="quiet" onClick={() => api.sync.signOut()}>{tr('acc_out')}</Btn></div></section>
      : <form class="account" onSubmit={e => { e.preventDefault(); void api.sync.signIn(user, pass, (e as SubmitEvent).submitter?.id === 'acc-new').then(ok => { if (ok) setPass(''); }); }}>
        <p>{tr('acc_guest')}</p><label>{tr('acc_user')}<input required autocomplete="username" value={user} onInput={e => setUser(e.currentTarget.value)} /></label><label>{tr('acc_pass')}<input required type="password" minLength={8} autocomplete="current-password" value={pass} onInput={e => setPass(e.currentTarget.value)} /></label>
        <div class="acts"><Btn look="go" type="submit" disabled={sync.busy}>{tr('acc_in')}</Btn><Btn type="submit" id="acc-new" disabled={sync.busy}>{tr('acc_new')}</Btn></div></form>}
    {sync.error && <p class="problem" role="alert"><Icon n="hazard" size={20} />{fault ? tr(fault) : tx(sync.error)} {tr('acc_offline')}</p>}
    <div class="acts save-acts"><Btn ic="download" onClick={save}>{tr('save_export')}</Btn><label class="btn btn-plain"><Icon n="swap" size={20} /><span>{tr('save_import')}</span><input type="file" accept="application/json,.json" onChange={load} /></label></div>
    {ask ? <div class="problem"><p>{tr('wipe_ask')}</p><div class="acts"><Btn look="danger" onClick={() => api.wipe()}>{tr('wipe_do')}</Btn><Btn look="quiet" onClick={() => setAsk(false)}>{tr('cancel')}</Btn></div></div> : <Btn look="quiet" ic="trash" onClick={() => setAsk(true)}>{tr('wipe')}</Btn>}
  </>;
}

const REPORTS = ['road', 'lanes', 'speed', 'turn', 'name'] as const;
function Data() {
  const { api, tr, tx, toast } = useUi(), m = api.manifest, [kind, setKind] = useState<typeof REPORTS[number]>('road'), [note, setNote] = useState('');
  return <div class="data"><p>{tr('d_notice')}</p><p dir="ltr">{tr('attribution')}</p>
    {m ? <><p class="hint">{tr('d_version', { v: m.map_version })}</p><h2>{tr('d_known')}</h2><Points ic="info" items={m.known.map(tx)} /><h2>{tr('d_sources')}</h2><dl class="sources">{m.sources.map(s => <div key={s.name}><dt>{s.name}</dt><dd dir="ltr">{s.version}</dd><dd dir="ltr">{s.licence}</dd></div>)}</dl></> : <p class="hint">{tr('d_no_manifest')}</p>}
    <h2>{tr('report')}</h2><p class="hint">{tr('rep_d')}</p>
    <form class="account" onSubmit={e => { e.preventDefault(); api.reportMapError(kind, note.trim()); setNote(''); toast(tr('rep_done')); }}><Seg label={tr('rep_kind')} value={kind} onPick={setKind} items={REPORTS.map(id => ({ id, label: tr(`rep_${id}`) }))} /><label>{tr('rep_note')}<textarea required rows={3} maxLength={400} value={note} onInput={e => setNote(e.currentTarget.value)} /></label><div class="acts"><Btn look="go" type="submit">{tr('rep_send')}</Btn></div></form>
  </div>;
}
