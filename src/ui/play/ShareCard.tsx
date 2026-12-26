import { useEffect, useRef, useState } from 'preact/hooks';
import type { JourneyResult } from '../../game/api';
import { useUi } from '../ctx';
import { dict } from '../i18n';
import { Btn } from '../parts';
import { cardFile, cardText, drawCard, H, toBlob, W } from './share';
import { usePlay } from './use';

/** The picture of a finished drive: look at it, put a name on it if you like, send or save it. */
export function ShareCard({ r, onClose }: { r: JourneyResult; onClose: () => void }) {
  const { api, tr, tx, fmt, mission, lang, toast } = useUi(), { w } = usePlay(), [name, setName] = useState(''), [ready, setReady] = useState(false), cv = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), photo = useRef<Blob | null>(null), turn = useRef(0), dir = dict(lang).dir, car = api.cars.find(c => c.id === r.car?.spec);
  const text = () => cardText({ app: tr('app'), score: w(r.daily ? 'd_result' : 's_score'), credit: tr('attribution'), title: r.mission ? mission(r.mission).title : tr(`mode_${r.mode}`), car: car ? tx(car.name) : '', dist: fmt.dist(r.distance), date: fmt.date(r.date), score_n: fmt.num(r.overall) }, name);
  const paint = async () => { const n = ++turn.current; await document.fonts?.ready; if (n !== turn.current || !cv.current) return; await drawCard(cv.current, text(), r.path, photo.current, dir); setReady(true); };
  useEffect(() => { let on = true; void api.snap().catch(() => null).then(b => { if (on) { photo.current = b; void paint(); } }); box.current?.querySelector<HTMLElement>('.btn-go')?.focus(); return () => { on = false; turn.current++; }; }, []); useEffect(() => { if (ready) void paint(); }, [name, lang]);
  const save = (b: Blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = cardFile(r); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(w('s_saved')); }, can = typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] });
  const out = async (send: boolean) => { const b = cv.current && await toBlob(cv.current); if (!b) { toast(w('s_failed')); return; } if (!send) { save(b); return; } try { await navigator.share({ files: [new File([b], cardFile(r), { type: 'image/jpeg' })], text: w('s_text') }); } catch (e) { if ((e as Error).name !== 'AbortError') save(b); } };
  return <div class="first share" role="dialog" aria-modal="true" aria-labelledby="share-t" ref={box} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); } }}><div class="first-card share-card">
    <h1 id="share-t">{w('s_card')}</h1>
    <canvas ref={cv} width={W} height={H} role="img" aria-label={w('s_alt')} />
    <div class="share-side"><label class="front-field"><b>{w('s_name')}</b><input maxLength={24} autocomplete="off" value={name} onInput={e => setName(e.currentTarget.value)} /><small>{w('s_name_d')}</small></label>
      <div class="stack">{can && <Btn look="go" disabled={!ready} onClick={() => void out(true)}>{w('s_send')}</Btn>}<Btn look={can ? 'plain' : 'go'} ic="download" disabled={!ready} onClick={() => void out(false)}>{w('s_save')}</Btn><Btn look="quiet" data-back onClick={onClose}>{w('r_close')}</Btn></div></div>
  </div></div>;
}
