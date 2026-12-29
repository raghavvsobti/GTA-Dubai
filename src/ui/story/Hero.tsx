import '../css/look.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import { photo, photos } from '../../core/photos';
import { forBody, sameLook } from '../../game/look';
import { LOOK, type Look } from '../../game/story/types';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Orbit } from '../Orbit';
import { Btn } from '../parts';
import { onResize } from '../resize';
import { Bust, CLOTH, Garment, HAIR, SKIN } from './Face';
import { Glyph, useWord } from './parts';
import type { Word } from './words';

export interface CreateHeroProps { look: Look; name: string; onChange(l: Look): void; onDone(): void; /** a way back. The story has none, there the look is the next step */ onBack?(): void; /** the free part of the screen for the 3D figure, in shares of its width and height */ onFree?(r: { x: number; y: number; w: number; h: number }): void }
type Group = 'body' | 'hair' | 'clothes'; type View = 'whole' | 'face';
const GROUPS: Group[] = ['body', 'hair', 'clothes'], SIX = [0, 1, 2, 3, 4, 5] as const, /** body a has two more, and they stand first */ EIGHT = [7, 6, 0, 1, 2, 3, 4, 5] as const;
/** More steps of the wheel than the way from the face to the shoes has. */ const FAR = 40;
const any = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
export const mixed = (): Look => { const body = any(['a', 'b'] as const), l = body === 'a' ? EIGHT : SIX; return forBody({ body, skin: any(SIX), hair: any(l), hairColour: any([0, 1, 2, 3] as const), beard: any([0, 1, 2] as const), outfit: any(l), colour: any(SIX), glasses: Math.random() < .35 }); };

/** The face or the clothes on the model. A device that cannot take the picture gets the drawing after a while, so that no tile changes its style under the finger. */
function Shot({ look, wear, late }: { look: Look; wear?: boolean; /** the camera had its time */ late: boolean }) {
  useStore(photos); const url = photo(JSON.stringify(wear ? { ...look, part: 'wear' } : look)); if (url?.startsWith('data:')) return <img src={url} alt="" />;
  return !late ? null : wear ? <Garment look={look} /> : <svg viewBox="8 0 84 84" aria-hidden="true"><Bust look={look} /></svg>;
}

/** The player's figure, large in the light of the evening. The choices are pictures and colours at the side (the lower half on a tall screen), and the figure stands free beside them. */
export function CreateHero({ look, name, onChange, onDone, onBack, onFree }: CreateHeroProps) {
  const t = useWord(), { api, fmt } = useUi(), [group, setGroup] = useState<Group>('body'), [view, setView] = useState<View>('whole'), panel = useRef<HTMLDivElement>(null), set = (o: Partial<Look>) => onChange(forBody({ ...look, ...o })), all = look.body === 'a' ? EIGHT : SIX;
  useEffect(() => {
    const el = panel.current; if (!el || !onFree) return;
    const tell = () => { const r = el.getBoundingClientRect(), W = innerWidth, H = innerHeight; /* upright the head stays below the title and the view keys */ const top = 72 / H; onFree(r.width > W * .8 ? { x: 0, y: top, w: 1, h: r.top / H - top } : r.left > W - r.right ? { x: 0, y: 0, w: r.left / W, h: 1 } : { x: r.right / W, y: 0, w: 1 - r.right / W, h: 1 }); };
    tell(); const end = onResize([el], tell); addEventListener('resize', tell); return () => { end(); removeEventListener('resize', tell); };
  }, []);
  const [late, setLate] = useState(false); useEffect(() => { const id = setTimeout(() => setLate(true), 7000); return () => clearTimeout(id); }, []);
  /** The camera goes to the face or to the whole person. */
  const see = (v: View) => { setView(v); api.orbit?.(0, 0, v === 'face' ? FAR : -FAR); }; useEffect(() => { see('whole'); }, []);
  const open = (g: Group) => { setGroup(g); see(g === 'hair' ? 'face' : 'whole'); };
  /** One row of pictures or colours. The name of the choice stands beside the heading. */
  const row = <K extends keyof Look>(k: K, values: readonly Look[K][], label: (v: Look[K]) => string, art: (l: Look) => preact.ComponentChildren, cls = '') => <section class={`look-row ${cls}`}><h3>{t(`l_${k}` as Word)}<span aria-hidden="true">{label(look[k])}</span></h3><div role="radiogroup" aria-label={t(`l_${k}` as Word)}>{values.map(v => <button key={String(v)} type="button" role="radio" aria-checked={look[k] === v} aria-label={label(v)} title={label(v)} onClick={() => set({ [k]: v } as Partial<Look>)}>{art(forBody({ ...look, [k]: v }))}</button>)}</div></section>;
  const head = (l: Look) => <Shot look={l} late={late} />, dot = (c: string) => <i style={{ background: c }}><Icon n="check" size={20} /></i>;
  return <main class="st-create"><Orbit />
    <header>{onBack && <button type="button" class="tool" aria-label={t('back')} data-back onClick={onBack}><Icon n="back" flip /></button>}<h1>{t('hero_title')}</h1></header>
    <div class="look-side" ref={panel}>
      <div class="tabs" role="tablist" aria-label={t('hero_title')}>{GROUPS.map(g => <button key={g} type="button" role="tab" aria-selected={g === group} aria-current={g === group ? 'true' : undefined} data-first={g === group ? '' : undefined} onClick={() => open(g)}>{t(`g_${g}`)}</button>)}</div>
      <div class="look-rows" role="tabpanel" aria-label={t(`g_${group}`)} key={group}>
        {group === 'body' && <>{row('body', ['a', 'b'] as const, v => t(`body_${v}`), head)}{row('skin', SIX, v => t('skin_n', { n: fmt.num(v + 1) }), l => dot(SKIN[l.skin]), 'look-dots')}{row('glasses', [false, true] as const, v => t(v ? 'glasses_1' : 'glasses_0'), head)}</>}
        {group === 'hair' && <>{row('hair', all, v => t(v === 5 ? `hair_5${look.body}` : `hair_${v}`), head)}{row('hairColour', [0, 1, 2, 3] as const, v => t(`hairColour_${v}`), l => dot(HAIR[l.hairColour]), 'look-dots')}{look.body === 'a' && row('beard', look.hair >= 6 ? [2] as const : [0, 1, 2] as const, v => t(`beard_${v}`), head)}</>}
        {group === 'clothes' && <>{row('outfit', all, v => t(`outfit_${v}`), l => <Shot look={l} wear late={late} />)}{row('colour', SIX, v => t(`colour_${v}`), l => dot(CLOTH[l.colour]), 'look-dots')}</>}
      </div>
      <div class="look-tools"><button type="button" onClick={() => onChange(mixed())}><Glyph n="dice" size={22} />{t('hero_random')}</button><button type="button" disabled={sameLook(look, LOOK)} onClick={() => onChange(LOOK)}><Icon n="restart" size={20} />{t('hero_usual')}</button></div>
    </div>
    <div class="look-view" role="radiogroup" aria-label={t('hero_view')}>{(['whole', 'face'] as const).map(v => <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => see(v)}>{t(`view_${v}`)}</button>)}<span aria-hidden="true">{t('hero_turn')}</span></div>
    <footer><Btn look="go" aria-label={name ? `${t('hero_go')}, ${name}` : t('hero_go')} onClick={onDone}>{t('hero_go')}</Btn></footer>
  </main>;
}
