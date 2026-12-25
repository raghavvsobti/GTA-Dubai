import { useUi } from '../ctx';
import { Face } from '../story';
import { Aloud, useFocus } from '../story/parts';
import { Amount, Bill, useLife } from './parts';
import type { MonthNote as Note } from '../../game/life';

/** What came in and what went out in a month. No alarm, one button. */
export function MonthNote({ note, onClose }: { note: Note; onClose(): void }) {
  const { fmt } = useUi(), { w, txt } = useLife(), main = useFocus<HTMLButtonElement>(note.n), rest = note.rest, all = Math.max(note.wage, note.rent + note.food, 1), title = w('m_title', { n: fmt.num(note.n) });
  const parts = ([['rent', note.rent], ['food', note.food], ['rest', Math.max(0, rest)]] as const).filter(x => x[1] > 0), news = note.movedTo ? w('down', { h: txt(note.movedTo) }) : note.late ? w('late') : '';
  return <div class="lf-veil"><section class="lf-month" role="dialog" aria-modal="true" aria-label={title} onKeyDown={e => { if (e.key === 'Tab') { e.preventDefault(); main.current?.focus(); } }}>
    <header class="sign"><h1>{title}</h1></header>
    <Bill><Amount label={w('wage')} n={note.wage} sign="+" /><Amount label={w('rent')} n={note.rent} sign="-" /><Amount label={w('food')} n={note.food} sign="-" /><Amount label={w(rest < 0 ? 'over' : 'rest')} n={Math.abs(rest)} sign={rest < 0 ? '-' : undefined} kind="sum" /></Bill>
    <div class="lf-share" role="img" aria-label={`${w('split')}: ${parts.map(([k, n]) => `${w(k)} ${fmt.num(Math.round(n / all * 100))}%`).join(', ')}`}>{parts.map(([k, n]) => <span key={k} class={`lf-${k}`} style={{ flexGrow: n / all }}><b>{fmt.num(Math.round(n / all * 100))}%</b></span>)}</div>
    <p class="lf-acc"><span>{w('account')}</span><b>{fmt.money(note.balance)}</b></p>
    {news && <div class="lf-news"><Face who="friend" size={3.5} /><p dir="auto">{news}</p></div>}
    <button ref={main} type="button" class="btn btn-go" data-back onClick={onClose}><span>{w('cont')}</span></button><Aloud>{`${title}. ${news}`}</Aloud>
  </section></div>;
}
