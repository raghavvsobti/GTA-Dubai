import '../css/account.css';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Device, Progress, SaveState } from '../../game/sync';
import { useStore, useUi } from '../ctx';
import { dict, languages } from '../i18n';
import { Icon, type IconName } from '../icons';
import { Btn, Seg } from '../parts';
import { Front } from '../Cover';
import { check } from './accountRules';
import { word, type Word } from './accountText';

export type Step = 'welcome' | 'in' | 'new' | 'forgot';
type Say = (k: Word, p?: Record<string, string | number>) => string;
const useWords = (): Say => { const { lang } = useUi(); return (k, p) => word(lang, k, p); };
const useSync = () => { const { api } = useUi(); return [api.sync, useStore(api.sync.state)] as const; };
const download = (name: string, text: string, type: string) => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type })); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };

function Fault({ code }: { code?: Word | null }) {
  const w = useWords(), { fmt } = useUi(), [, s] = useSync(); if (!code && !s.error) return null;
  const k = `e_${s.error}` as Word, known = w(k) ? k : 'e_failed';
  return <p class="problem" role="alert"><Icon n="hazard" size={20} /><span>{code ? w(code) : w(known, { n: fmt.num(Math.max(1, Math.ceil(s.wait / 60))) })}</span></p>;
}
function Secret({ label, value, set, kind, hint }: { label: string; value: string; set: (v: string) => void; kind: 'current-password' | 'new-password'; hint?: string }) {
  const w = useWords(), [open, setOpen] = useState(false);
  return <div class="acc-field"><label><b>{label}</b>{hint && <small>{hint}</small>}<input required dir="ltr" type={(open ? 'text' : 'password') as 'password'} autocomplete={kind} autocapitalize="none" spellcheck={false} maxLength={200} value={value} onInput={e => set(e.currentTarget.value)} /></label>
    <button type="button" class="acc-eye" aria-pressed={open} aria-label={`${w(open ? 'hide' : 'show')}: ${label}`} onClick={() => setOpen(!open)}>{w(open ? 'hide' : 'show')}</button></div>;
}

/** Sign in, create an account, or set a new password with the recovery code. */
function Entry({ step, go, user: fixed = '' }: { step: Exclude<Step, 'welcome'>; go: (s: Step) => void; user?: string }) {
  const w = useWords(), [sync, s] = useSync(), [user, setUser] = useState(fixed), [pass, setPass] = useState(''), [code, setCode] = useState(''), [bad, setBad] = useState<Word | null>(null), make = step !== 'in';
  useEffect(() => { setBad(null); setPass(''); sync.state.patch({ error: sync.state.value.save === 'expired' ? sync.state.value.error : '' }); }, [step]);
  const send = async (e: Event) => {
    e.preventDefault(); if (s.busy) return; const b = make ? check(user, pass) : null; setBad(b); if (b) return;
    if (await (step === 'forgot' ? sync.recover(user, code, pass) : sync.signIn(user, pass, step === 'new'))) { setPass(''); setCode(''); }
  };
  return <form class="acc-form" onSubmit={send}>
    {step === 'forgot' && <p>{w('forgot_d')}</p>}
    <label class="acc-field"><b>{w('name')}</b>{step === 'new' && <small>{w('name_child')}</small>}<input required dir="ltr" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck={false} maxLength={24} value={user} onInput={e => setUser(e.currentTarget.value)} />{step === 'new' && <small>{w('name_d')}</small>}</label>
    {step === 'forgot' && <label class="acc-field"><b>{w('code')}</b><small>{w('code_d')}</small><input required dir="ltr" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck={false} maxLength={40} placeholder="XXXXX-XXXXX-XXXXX-XXXXX" value={code} onInput={e => setCode(e.currentTarget.value)} /></label>}
    <Secret label={w(step === 'forgot' ? 'pass_new' : 'pass')} hint={make ? w('pass_d') : undefined} value={pass} set={setPass} kind={make ? 'new-password' : 'current-password'} />
    <Fault code={bad} />
    <Btn look="go" type="submit" disabled={s.busy}>{s.busy ? w('busy') : w(step === 'forgot' ? 'forgot_do' : step)}</Btn>
    <div class="acts acc-links">{step !== 'in' && <Btn look="quiet" onClick={() => go('in')}>{w('have')}</Btn>}{step !== 'new' && <Btn look="quiet" onClick={() => go('new')}>{w('new')}</Btn>}{step === 'in' && <Btn look="quiet" onClick={() => go('forgot')}>{w('forgot')}</Btn>}</div>
    {step === 'forgot' && <p class="hint">{w('forgot_none')}</p>}
  </form>;
}

const Card = ({ title, children, foot, id }: { title: string; children: ComponentChildren; foot?: ComponentChildren; id?: string }) =>
  <div class="ob acc-card"><header class="acc-top"><h1 id={id} tabIndex={-1}>{title}</h1></header><div class="ob-body">{children}</div>{foot && <footer class="sheet-foot">{foot}</footer>}</div>;

type Gone = '' | 'no_server' | 'setup' | 'database';
const TOLD = { no_server: 'srv_no', setup: 'srv_setup', database: 'srv_db' } as const;
/** A text, or in its place what is wrong with the server. All of them lie in one cell and only one is visible, so the answer of the server changes no size and no button moves under a finger. */
function Server({ gone, ask, lead }: { gone: Gone; ask: () => void; lead?: boolean }) {
  const w = useWords(), off = (k: Gone) => gone === k ? '' : 'acc-off';
  return <div class="acc-server" role="status"><p class={`${lead ? 'acc-lead' : 'hint'} ${off('')}`}>{w(lead ? 'lead' : 'guest_d')}</p>
    {(Object.keys(TOLD) as (keyof typeof TOLD)[]).map(k => <div key={k} class={`problem ${off(k)}`}><p>{w(TOLD[k])}</p><Btn look="quiet" ic="restart" onClick={ask}>{w('retry')}</Btn></div>)}</div>;
}

/** First screen for a new visitor. onDone(true) = a story is loaded. onDone(false) = signed in, but the account is still empty. */
export function Account({ start = 'welcome', onDone, onGuest }: { start?: Step; onDone: (played: boolean) => void; onGuest: () => void }) {
  const { api, lang } = useUi(), w = useWords(), [sync, s] = useSync(), [step, setStep] = useState<Step>(start), [gone, setGone] = useState<Gone>(''), title = useRef<HTMLDivElement>(null), was = useRef(false);
  const ask = () => void sync.reach().then(setGone), signed = s.mode === 'account' && s.save !== 'expired' && !s.ask;
  useEffect(ask, []); useEffect(() => { if (signed) onDone(sync.loaded()); }, [signed]);
  useLayoutEffect(() => { if (step === start && !was.current) return; was.current = true; title.current?.querySelector('.ob-body')?.scrollTo(0, 0); title.current?.querySelector<HTMLElement>('h1, .front-play')?.focus({ preventScroll: true }); }, [step]);
  // One big way into the game. The account is the smaller choice below or beside it, so the picture stays free.
  if (step === 'welcome') return <Front start><div class="front-lang"><Seg label={dict(lang).name} value={lang} onPick={l => api.settings.patch({ lang: l })} items={languages.map(id => ({ id, label: dict(id).name }))} /></div>
    <section class="front-dock" ref={title}><button type="button" class="btn btn-go front-way front-play" onClick={onGuest}><Icon n="play" size={28} /><span><b>{w('play')}</b><small>{w('play_d')}</small></span></button>
      <div class="front-acc"><Server lead gone={gone} ask={ask} /><div class="acts"><Btn ic="user" onClick={() => setStep('in')}>{w('in')}</Btn><Btn ic="plus" onClick={() => setStep('new')}>{w('new')}</Btn></div></div></section></Front>;
  return <Front plain><div class="front-slot" ref={title}><Card title={w(step)} foot={<><Btn data-back onClick={() => setStep('welcome')}>{w('back')}</Btn><Btn look="quiet" onClick={onGuest}>{w('guest')}</Btn></>}>
      <Entry step={step} go={setStep} /><Server gone={gone} ask={ask} />
    </Card>
  </div></Front>;
}

// Questions on top of every screen ------------------------------------------------------------------------------------
const Facts = ({ p }: { p: Progress | null }) => {
  const w = useWords(), { fmt } = useUi();
  return <span class="acc-facts">{p ? <><span dir="auto"><strong>{p.name}</strong></span><span>{w('level', { n: fmt.num(p.level) })}</span><span>{w('beats', { n: fmt.num(p.beats) })}</span><span>{w('drives', { n: fmt.num(p.drives) })}</span><span>{fmt.money(p.money)}</span><span>{w('saved_at', { when: fmt.date(p.updated) })}</span></> : <span>{w('none')}</span>}</span>;
};
function Ask({ id }: { id: string }) {
  const w = useWords(), [sync, s] = useSync(), [pick, setPick] = useState<'account' | 'device' | null>(null), [busy, setBusy] = useState(false), a = s.ask!;
  const answer = (k: typeof pick) => { setBusy(true); void sync.choose(k).finally(() => setBusy(false)); };
  const option = (k: 'account' | 'device', title: string, sub: string, p: Progress | null) => <button type="button" class="choice" role="radio" aria-checked={pick === k} onClick={() => setPick(k)}><span><b>{title}</b><Facts p={p} /><small>{sub}</small></span><Icon n="check" size={20} /></button>;
  return <Card id={id} title={w('ask')} foot={<><Btn look="quiet" data-back disabled={busy} onClick={() => answer(null)}>{w('ask_out')}</Btn><Btn look="go" disabled={!pick || busy} onClick={() => answer(pick)}>{w(busy ? 'busy' : 'next')}</Btn></>}>
    <p>{w('ask_d', { user: a.user })}</p>{a.owner && <p class="problem"><Icon n="hazard" size={20} /><span>{w('ask_other', { owner: a.owner })}</span></p>}
    <div class="choices acc-choices" role="radiogroup" aria-labelledby={id}>{option('account', w(a.account ? 'ask_acc' : 'ask_empty'), w('ask_acc_d'), a.account)}{option('device', w('ask_dev'), w(a.account ? 'ask_dev_d' : 'ask_dev_empty_d'), a.device)}</div>
  </Card>;
}
function Code({ id }: { id: string }) {
  const w = useWords(), [sync, s] = useSync(), [ok, setOk] = useState(false), [did, setDid] = useState<Word | null>(null), user = s.user || s.ask?.user || '';
  const copy = () => navigator.clipboard.writeText(s.code).then(() => setDid('copied'), () => setDid('copy_no'));
  return <Card id={id} title={w('rc')} foot={<Btn look="go" disabled={!ok} onClick={() => sync.codeSaved()}>{w('next')}</Btn>}>
    <p>{w('rc_d')}</p><p class="acc-code" dir="ltr" translate={false}>{s.code}</p>
    <div class="acts"><Btn ic="check" onClick={() => void (navigator.clipboard ? copy() : setDid('copy_no'))}>{w('copy')}</Btn><Btn ic="download" onClick={() => download('drive-dubai-recovery-code.txt', w('rc_file', { user, code: s.code, site: location.host }), 'text/plain;charset=utf-8')}>{w('file')}</Btn><span role="status">{did && w(did)}</span></div>
    <p class="hint">{w('rc_old')}</p>
    <label class="acc-check"><input type="checkbox" checked={ok} onChange={e => setOk(e.currentTarget.checked)} /><span>{w('rc_ok')}</span></label>
  </Card>;
}
/** Shows a new recovery code, or asks which progress to keep. Everything else waits. App renders it once, as the last child. */
export function AccountGate() {
  const [, s] = useSync(), box = useRef<HTMLDivElement>(null), kind = s.code ? 'code' : s.ask ? 'ask' : '';
  useLayoutEffect(() => {
    const me = box.current, root = me?.parentElement; if (!kind || !me || !root) return; const was = document.activeElement as HTMLElement | null, off = new Set<HTMLElement>();
    const hide = () => { for (const e of root.children) if (e instanceof HTMLElement && e !== me && !e.hidden) { e.hidden = true; off.add(e); } }, seen = new MutationObserver(hide); hide(); seen.observe(root, { childList: true });
    // The screen below must not answer Escape.
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); } }; addEventListener('keydown', key, true); me.querySelector('h1')?.focus();
    return () => { seen.disconnect(); removeEventListener('keydown', key, true); for (const e of off) e.hidden = false; if (was?.isConnected) was.focus(); };
  }, [kind]);
  return kind ? <div class="splash-form acc-gate" role="dialog" aria-modal="true" aria-labelledby="acc-title" ref={box}>{kind === 'code' ? <Code id="acc-title" /> : <Ask id="acc-title" />}</div> : null;
}

// Settings -------------------------------------------------------------------------------------------------------------
const STATE: Record<SaveState, IconName> = { none: 'phone', saved: 'check', saving: 'restart', offline: 'phone', expired: 'hazard' };
/** One line that says where the progress is. For the menu, the pause screen and the settings. */
export function SaveMark() { const w = useWords(), [, s] = useSync(); return <p class="acc-mark" role="status" data-save={s.save}><Icon n={STATE[s.save]} size={20} /><span>{w(`s_${s.save}`)}</span></p>; }

function Devices() {
  const w = useWords(), { fmt } = useUi(), [sync, s] = useSync(), [list, setList] = useState<Device[] | null>(null), load = () => void sync.devices().then(setList); useEffect(load, []);
  return <><ul class="rows">{list?.map(d => <li key={d.id} class="row"><span class="row-main"><b>{d.device || w('dev_unknown')}</b><small>{d.current ? w('dev_this') : w('dev_since', { when: fmt.date(d.created) })}</small></span>{!d.current && <Btn look="quiet" disabled={s.busy} onClick={() => void sync.endDevice(d.id).then(load)}>{w('dev_end')}</Btn>}</li>)}</ul>
    {list && list.length > 1 && <Btn disabled={s.busy} onClick={() => void sync.endOthers().then(load)}>{w('dev_all')}</Btn>}</>;
}
type Tool = 'pw' | 'rc_new' | 'dev' | 'del';
function Tools() {
  const w = useWords(), { toast } = useUi(), [sync, s] = useSync(), [open, setOpen] = useState<Tool | null>(null), [pass, setPass] = useState(''), [next, setNext] = useState(''), [bad, setBad] = useState<Word | null>(null);
  const show = (t: Tool) => { setOpen(open === t ? null : t); setPass(''); setNext(''); setBad(null); sync.state.patch({ error: '' }); };
  const send = async (e: Event) => {
    e.preventDefault(); const b = open === 'pw' ? check(s.user, next) : null; setBad(b); if (b || s.busy) return;
    if (await (open === 'pw' ? sync.password(pass, next) : open === 'rc_new' ? sync.newCode(pass) : sync.remove(pass))) { if (open === 'pw') toast(w('pw_ok')); setOpen(null); setPass(''); setNext(''); }
  };
  const tool = (t: Tool, ic: IconName) => <div class="acc-tool"><button type="button" class="acc-open" aria-expanded={open === t} onClick={() => show(t)}><Icon n={ic} size={20} /><span>{w(t)}</span><Icon n="down" size={20} /></button>
    {open === t && <div class="acc-inner">{t === 'dev' ? <><Devices /><Fault /></> : <form class="acc-form" onSubmit={send}><p>{w(`${t}_d`)}</p><input hidden readOnly name="username" autocomplete="username" value={s.user} />
      <Secret label={w('pass_now')} value={pass} set={setPass} kind="current-password" />{t === 'pw' && <Secret label={w('pass_new')} hint={w('pass_d')} value={next} set={setNext} kind="new-password" />}<Fault code={bad} />
      <Btn type="submit" look={t === 'del' ? 'danger' : 'plain'} disabled={s.busy}>{w(s.busy ? 'busy' : t === 'del' ? 'del_do' : t)}</Btn></form>}</div>}</div>;
  return <div class="acc-tools">{tool('pw', 'lock')}{tool('rc_new', 'shield')}{tool('dev', 'phone')}
    <div class="acc-tool"><button type="button" class="acc-open" onClick={() => void sync.download().then(t => { if (t) download('drive-dubai-account.json', t, 'application/json'); else toast(w('e_failed')); })}><Icon n="download" size={20} /><span>{w('data')}<small>{w('data_d')}</small></span></button></div>{tool('del', 'trash')}</div>;
}
/** Account part of the settings. */
export function AccountPanel() {
  const w = useWords(), { fmt } = useUi(), [sync, s] = useSync(), [step, setStep] = useState<Step>('in'), [lose, setLose] = useState(false), out = s.save === 'expired';
  if (s.mode === 'guest') return <section class="acc-panel"><SaveMark /><p>{w('lead')}</p><h2>{w(step === 'welcome' ? 'in' : step)}</h2><Entry step={step === 'welcome' ? 'in' : step} go={setStep} /></section>;
  const leave = () => void sync.signOut().then(ok => setLose(!ok));
  return <section class="acc-panel"><p><b>{w('as', { user: s.user })}</b></p><SaveMark />
    {s.save === 'offline' && <p class="hint">{w('s_offline_d')}</p>}{s.last && <p class="hint">{w('last', { when: fmt.date(s.last) })}</p>}
    {out ? <Entry step={step === 'forgot' ? 'forgot' : 'in'} go={x => setStep(x === 'forgot' ? x : 'in')} user={s.user} key={s.user} /> : !lose && <><div class="acts"><Btn ic="restart" disabled={s.save === 'saving'} onClick={() => void sync.now()}>{w('now')}</Btn><Btn ic="exit" disabled={s.busy} onClick={leave}>{w(s.busy ? 'busy' : 'out')}</Btn></div><p class="hint">{w('out_d')}</p></>}
    {out && !lose && <Btn look="quiet" ic="trash" onClick={() => setLose(true)}>{w('out_clear')}</Btn>}
    {lose && <div class="problem" role="alert"><p>{w(out ? 'out_ask_exp' : 'out_ask')}</p><div class="acts">{!out && <Btn onClick={leave} disabled={s.busy}>{w('retry')}</Btn>}<Btn look="danger" onClick={() => void sync.signOut(true)}>{w(out ? 'out_clear' : 'out_any')}</Btn><Btn look="quiet" onClick={() => setLose(false)}>{w('cancel')}</Btn></div></div>}
    {!out && <Tools />}
  </section>;
}
