import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import type { Line, Look } from '../../game/story/types';
import { useUi } from '../ctx';
import { CarArt } from '../CarArt';
import { Icon } from '../icons';
import { Bust, backOf } from './Face';
import type { Doc } from './logic';
import { useWord } from './parts';
import type { Word } from './words';

/** Field, ink and picture of each card. Own designs: no card copies the layout, the seal or the pattern of a real one. */
const STYLE: Record<Doc, { field: string; ink: string; note: Word }> = {
  contract: { field: '#fbfcf8', ink: '#0b2a33', note: 'job' }, visa: { field: '#ecd9b0', ink: '#3a2a10', note: 'resident' }, eid: { field: '#bfdcd6', ink: '#0b2a33', note: 'resident' }, learner: { field: '#f7c566', ink: '#33230a', note: 'with_instructor' }, licence: { field: '#0b2a33', ink: '#fbfcf8', note: 'light' },
};
const ART: Record<Doc, ComponentChildren> = {
  contract: <><path d="M0 0H12V200H0Z" fill="#a8452f" /><g stroke="#0b2a33" stroke-opacity=".16" stroke-width="4">{[0, 1, 2, 3, 4].map(i => <path key={i} d={`M196 ${64 + i * 17}H${i % 2 ? 268 : 296}`} />)}</g><path d="M206 160c8-18 13-16 12-4s6 6 11-3 7 0 11 3 14-3 26-5" fill="none" stroke="#24406e" stroke-width="3" stroke-linecap="round" /></>,
  visa: <><g fill="none" stroke="#8a6420" stroke-opacity=".28" stroke-width="2">{[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M150 ${212 - i * 17}C190 ${176 - i * 17} 220 ${236 - i * 17} 262 ${198 - i * 17}S310 ${190 - i * 17} 330 ${196 - i * 17}`} />)}</g><circle cx="276" cy="58" r="20" fill="#d39a2d" opacity=".75" /><path d="M238 90h76" stroke="#8a6420" stroke-opacity=".5" stroke-width="2" /></>,
  eid: <><g fill="#147078" opacity=".2"><path d="M176 200V130h16V104h14v96M214 200V86l12-12v126M232 200V120h18v80M256 200V62l6-26 6 26v138M276 200V112h16v88M298 200V134h22v66Z" /></g><path d="M0 188H320V200H0Z" fill="#147078" /></>,
  learner: <><g class="st-keep"><path d="M226 38h72v72h-72z" fill="#fbfcf8" stroke="#33230a" stroke-width="4" /><path d="M250 54v40h26" fill="none" stroke="#c93a2c" stroke-width="10" /></g><g fill="#33230a" opacity=".12">{[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M${-20 + i * 54} 200l22-24h26l-22 24z`} />)}</g></>,
  licence: <><path d="M170 200L246 74H254L330 200Z" fill="#26373d" /><path d="M170 200L246 74M330 200L254 74" stroke="#f5a623" stroke-width="2.5" /><g fill="#fbfcf8"><path d="M246 196l2-26h4l2 26zM247.4 160l1.4-18h2.400l1.4 18zM248.6 134l.9-13h1l.9 13zM249.2 114l.5-9h.600l.5 9z" /></g><path d="M196 74V58h9V44h8v30M219 74V34l7-6v46M232 74V52h9v22M262 74V40l3-14 3 14v34M274 74V50h9v24M288 74V60h12v14" fill="#147078" /><path d="M170 74H330" stroke="#147078" stroke-width="2" /></>,
};

interface DocCardProps { doc: Doc; name: string; look?: Look; /** story day */ day?: number | null }
/** One card from the wallet. Its lower edge says that it is a game item. */
export function DocCard({ doc, name, look, day }: DocCardProps) {
  const t = useWord(), { fmt } = useUi(), s = STYLE[doc], clip = useId();
  return <article class={`st-doc st-doc-${doc}`} style={{ '--field': s.field, '--doc-ink': s.ink }}>
    <svg class="st-doc-art" viewBox="0 0 320 200" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">{ART[doc]}</svg>
    <h3>{t(`doc_${doc}`)}</h3>
    <svg class="st-doc-face" viewBox="0 0 100 100" aria-hidden="true"><clipPath id={clip}><rect width="100" height="100" rx="10" /></clipPath><g clip-path={`url(#${clip})`}><rect width="100" height="100" fill={backOf('hero')} /><Bust look={look} /></g></svg>
    <dl><div><dt>{t('holder')}</dt><dd dir="auto">{name || t('you')}</dd></div>{!!day && <div><dt>{t('issued')}</dt><dd>{t('day', { n: fmt.num(day) })}</dd></div>}</dl>
    <p class="st-doc-note">{t(s.note)}</p><p class="st-doc-game">{t('game_item')}</p>
  </article>;
}

const isDoc = (p: string): p is Doc => p in STYLE;
const SHOTS: Record<Exclude<NonNullable<Line['photo']>, Doc>, { word: Word; art: ComponentChildren }> = {
  keys: { word: 'ph_keys', art: <><rect width="200" height="120" fill="#e3c998" /><path d="M0 84H200V120H0Z" fill="#c9a970" /><g fill="none" stroke="#5b6a6c" stroke-width="6"><circle cx="86" cy="50" r="17" /><path d="M98 62l38 34M122 83l8-9M131 91l8-9" /></g><g fill="none" stroke="#a8452f" stroke-width="6"><circle cx="114" cy="42" r="13" /><path d="M108 54l-26 48M90 86l10 6" /></g></> },
  eye: { word: 'ph_eye', art: <><rect width="200" height="120" fill="#bfdcd6" /><rect x="62" y="10" width="76" height="100" rx="5" fill="#fbfcf8" /><g fill="none" stroke="#0b2a33" stroke-linecap="square"><path d="M108 22h-15v18h15M93 31h12" stroke-width="5" /><path d="M78 52v11h8M96 63V52h8v11zM114 52h9M118 52v11" stroke-width="3" /><path d="M80 76h6v7M92 83v-7h5M103 76v7h5M115 76h5v7" stroke-width="2" /></g><circle cx="136" cy="98" r="14" fill="#147078" /><path d="M129 98l5 5 9-10" fill="none" stroke="#fff" stroke-width="3.5" /></> },
  theory: { word: 'ph_theory', art: <><rect width="200" height="120" fill="#147078" /><path d="M100 14l44 76H56z" fill="#fbfcf8" stroke="#c93a2c" stroke-width="8" stroke-linejoin="round" /><path d="M100 40v24M100 74v3" stroke="#0b2a33" stroke-width="7" stroke-linecap="round" /><circle cx="146" cy="94" r="15" fill="#f5a623" /><path d="M139 94l5 5 9-10" fill="none" stroke="#0b2a33" stroke-width="3.5" /></> },
  car: { word: 'ph_car', art: <><rect width="200" height="120" fill="#dcc59b" /><rect y="78" width="200" height="42" fill="#2c4148" /><path d="M20 78V50h18v28M46 78V34h14v44M150 78V42h16v36M172 78V56h16v22" fill="#4b8586" /><svg x="20" y="36" width="160" height="66" viewBox="0 0 220 80"><CarArt category="compact" colour="#eef0ea" /></svg></> },
  map: { word: 'ph_map', art: <><rect width="200" height="120" fill="#e7ebe6" /><path d="M0 26H200M0 92H200M44 0V120M150 0V120" stroke="#b9c5bf" stroke-width="7" /><path d="M0 0H60C54 30 30 38 0 40Z" fill="#9cc9cf" /><path d="M20 120V92H96V26H146" fill="none" stroke="#f5a623" stroke-width="7" stroke-linejoin="round" /><path d="M146 38s14-12 14-23a14 14 0 1 0-28 0c0 11 14 23 14 23z" fill="#0e5a60" /><circle cx="146" cy="15" r="5" fill="#fbfcf8" /></> },
};
/** A picture inside a chat or beside a spoken line. */
export function Shot({ photo, name, look, day }: { photo: NonNullable<Line['photo']>; name: string; look?: Look; day?: number }) {
  const t = useWord(); if (isDoc(photo)) return <DocCard doc={photo} name={name} look={look} day={day} />;
  const s = SHOTS[photo]; return <figure class="st-shot"><svg viewBox="0 0 200 120" aria-hidden="true">{s.art}</svg><figcaption>{t(s.word)}</figcaption></figure>;
}

/** An empty place in the wallet. */
export const DocSlot = ({ doc }: { doc: Doc }) => { const t = useWord(); return <div class="st-slot"><Icon n="lock" size={20} /><span><b>{t(`doc_${doc}`)}</b><small>{t('doc_none')}</small></span></div>; };
