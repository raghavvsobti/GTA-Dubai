import { useState } from 'preact/hooks';
import { clean, CODES, GROUPS, type Code } from '../../game/cheats/store';
import { chw, codeText } from '../../game/cheats/words';
import { useStore, useUi } from '../ctx';
import { Sheet } from '../parts';
import { Icon } from '../icons';
import '../css/cheats.css';

/** Pause, Cheats: every code with a button, for thumbs, pads and people who do not type. */
export function Cheats() {
  const { api, lang, hands, toast } = useUi(), s = useStore(api.cheats.state), [q, setQ] = useState(''), C = api.cheats, gang = C.gang, k = clean(q), low = q.trim().toLowerCase();
  const all = CODES.filter(c => (gang || c.group !== 'gang') && (!low || !!k && c.id.includes(k) || codeText(c.id, lang).toLowerCase().includes(low)));
  const press = (c: Code) => { const a = C.run(c.id); if (!a.ok) toast(a.text); else if (c.kind === 'go' && c.id !== 'CHEATSOFF') api.resume(); };
  const row = (c: Code) => { const on = s.on.includes(c.id); return <li key={c.id}><button type="button" class="cheat-row" {...(c.kind === 'go' ? {} : { role: 'switch', 'aria-checked': on })} onClick={() => press(c)}><b dir="ltr">{c.id}</b><span>{codeText(c.id, lang)}</span>{c.kind === 'go' ? <i class="cheat-go">{chw('go', lang)}</i> : <i class="cheat-switch" data-on={on || undefined}><i /></i>}</button></li>; };
  return <Sheet wide title="x_cheats" note={s.on.length > 0 && <button type="button" class="btn btn-plain" onClick={() => C.run('CHEATSOFF')}>CHEATSOFF</button>}>
    <div class="cheat-page"><label class="search"><Icon n="search" size={20} /><input type="search" value={q} placeholder={chw('search', lang)} aria-label={chw('search', lang)} onInput={e => setQ(e.currentTarget.value)} /></label>
      <p class="hint">{hands === 'keys' ? `${chw('how', lang)} ` : ''}{chw('once', lang)}</p>
      <div class="cheat-groups">{GROUPS.map(g => { const l = all.filter(c => c.group === g); return l.length > 0 && <section key={g}><h2>{chw(`g_${g}`, lang)}</h2><ul>{l.map(row)}</ul></section>; })}</div>
      {!all.length && <p>{chw('none', lang)}</p>}</div>
  </Sheet>;
}
