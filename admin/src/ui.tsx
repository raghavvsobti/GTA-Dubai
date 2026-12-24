import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { ApiError } from './api';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export const when = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Not known';
export const n = (v: number | null | undefined, d = 0) => v == null ? '–' : v.toLocaleString('en-GB', { maximumFractionDigits: d });
export const OPS: Record<string, string> = { 'edge.set': 'Change values', 'edge.close': 'Close road', 'ban.add': 'Ban a turn', landmark: 'Landmark', sign: 'Road sign' };

export function State({ s }: { s: string }) { return <span class={`state ${s}`}>{s.replace(/_/g, ' ')}</span>; }
export function Problem({ e }: { e: unknown }) {
  if (!e) return null; const a = e as ApiError, list = (a.details ?? []).filter(d => d !== a.message);
  return <div class="problem" role="alert"><p>{a.message ?? String(e)}</p>{list.length > 0 && <ul>{list.slice(0, 12).map(d => <li>{d}</li>)}</ul>}{list.length > 12 && <p>{list.length - 12} more</p>}</div>;
}
export function Empty({ children }: { children: ComponentChildren }) { return <p class="empty">{children}</p>; }
export function Field({ label, hint, children }: { label: string; hint?: string; children: ComponentChildren }) { return <label class="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>; }

/** Loads data and keeps the last good answer while it reloads. */
export function useLoad<T>(f: () => Promise<T>, deps: unknown[] = []) {
  const [s, set] = useState<{ data: T | null; error: unknown; busy: boolean }>({ data: null, error: null, busy: true }), run = useRef(0);
  const reload = useCallback(() => { const id = ++run.current; set(q => ({ ...q, busy: true })); return f().then(data => { if (id === run.current) set({ data, error: null, busy: false }); }, error => { if (id === run.current) set(q => ({ ...q, error, busy: false })); }); }, deps);
  useEffect(() => { void reload(); return () => { run.current++; }; }, [reload]);
  return { ...s, reload };
}
/** One request at a time, with its error next to the button. */
export function useAction() {
  const [busy, setBusy] = useState(false), [error, setError] = useState<unknown>(null);
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setError(null); try { await f(); return true; } catch (e) { setError(e); return false; } finally { setBusy(false); } };
  return { busy, error, run, clear: () => setError(null) };
}

/** Asks for a written reason before a change. The reason goes into the audit log. */
export function Confirm({ title, text, verb, danger, onDone, onClose }: { title: string; text?: ComponentChildren; verb: string; danger?: boolean; onDone: (reason: string) => Promise<unknown>; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [reason, setReason] = useState(''), a = useAction();
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} onClose={onClose} aria-labelledby="dlg">
    <form onSubmit={async e => { e.preventDefault(); if (await a.run(() => onDone(reason.trim()))) ref.current?.close(); }}>
      <h2 id="dlg">{title}</h2>{text && <div class="muted">{text}</div>}
      <Field label="Reason" hint="At least 5 characters. Saved in the audit log."><textarea rows={3} autofocus required minLength={5} maxLength={1000} value={reason} onInput={e => setReason(e.currentTarget.value)} /></Field>
      <Problem e={a.error} />
      <div class="row end"><button type="button" onClick={() => ref.current?.close()}>Cancel</button><button class={danger ? 'danger' : 'primary'} disabled={a.busy || reason.trim().length < 5}>{a.busy ? 'Working…' : verb}</button></div>
    </form>
  </dialog>;
}
export function Copy({ text }: { text: string }) {
  const [ok, set] = useState(false);
  return <button type="button" class="small" onClick={() => void navigator.clipboard.writeText(text).then(() => { set(true); setTimeout(() => set(false), 1500); })}>{ok ? 'Copied' : 'Copy'}</button>;
}
export function Rebuild({ lines }: { lines: string[] }) {
  if (!lines.length) return <p class="ok">The map build contains every published correction.</p>;
  return <div class="rebuild"><p>The map files do not contain the published corrections yet. Run these commands in the repository, then reload.</p><pre tabIndex={0}>{lines.join('\n')}</pre><Copy text={lines.join('\n')} /></div>;
}
