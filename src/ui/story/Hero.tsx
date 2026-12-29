import { useEffect, useRef, useState } from 'preact/hooks';
import type { Look } from '../../game/story/types';
import { useUi } from '../ctx';
import { Icon } from '../icons';
import { Orbit } from '../Orbit';
import { Btn } from '../parts';
import { Bust, CLOTH, Face, Garment, HAIR, SKIN } from './Face';
import { Glyph, useWord, type GlyphName } from './parts';
import type { Word } from './words';
import { onResize } from '../resize';

export interface CreateHeroProps { look: Look; name: string; onChange(l: Look): void; onDone(): void; /** the free part of the screen for the 3D figure, in shares of its width and height */ onFree?(r: { x: number; y: number; w: number; h: number }): void }
type Group = 'body' | 'hair' | 'clothes';
const GROUPS: [Group, GlyphName][] = [['body', 'body'], ['hair', 'hair'], ['clothes', 'shirt']], SIX = [0, 1, 2, 3, 4, 5] as const, /** body a has one more, and it stands first */ SEVEN = [6, 0, 1, 2, 3, 4, 5] as const;
const any = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
export const mixed = (): Look => { const body = any(['a', 'b'] as const), l = body === 'a' ? SEVEN : SIX; return { body, skin: any(SIX), hair: any(l), hairColour: any([0, 1, 2, 3] as const), beard: any([0, 1, 2] as const), outfit: any(l), colour: any(SIX), glasses: Math.random() < .35 }; };
/** What only body a has goes to the nearest of the others, and swept back hair comes with its beard. */
export const forBody = (l: Look): Look => l.body === 'a' ? l.hair === 6 && l.beard !== 2 ? { ...l, beard: 2 } : l : { ...l, beard: l.hair === 6 ? 0 : l.beard, hair: l.hair === 6 ? 1 : l.hair, outfit: l.outfit === 6 ? 4 : l.outfit };

/** Builds the player's figure. The controls hold one side (the lower half on a tall screen), the figure stands on the other. */
export function CreateHero({ look, name, onChange, onDone, onFree }: CreateHeroProps) {
  const t = useWord(), { fmt } = useUi(), [group, setGroup] = useState<Group>('body'), panel = useRef<HTMLDivElement>(null), set = (o: Partial<Look>) => onChange(forBody({ ...look, ...o })), all = look.body === 'a' ? SEVEN : SIX;
  useEffect(() => {
    const el = panel.current; if (!el || !onFree) return;
    const tell = () => { const r = el.getBoundingClientRect(), W = innerWidth, H = innerHeight; onFree(r.width > W * .8 ? { x: 0, y: 0, w: 1, h: r.top / H } : r.left > W - r.right ? { x: 0, y: 0, w: r.left / W, h: 1 } : { x: r.right / W, y: 0, w: 1 - r.right / W, h: 1 }); };
    tell(); const end = onResize([el], tell); addEventListener('resize', tell); return () => { end(); removeEventListener('resize', tell); };
  }, []);
  /** One row of pictures. */
  const row = <K extends keyof Look>(k: K, values: readonly Look[K][], label: (v: Look[K]) => string, art: (l: Look) => preact.ComponentChildren, cls = '') => <section class={`st-pick ${cls}`}><h3>{t(`l_${k}` as Word)}</h3><div role="radiogroup" aria-label={t(`l_${k}` as Word)}>{values.map(v => <button key={String(v)} type="button" role="radio" aria-checked={look[k] === v} aria-label={label(v)} onClick={() => set({ [k]: v } as Partial<Look>)}>{art({ ...look, [k]: v })}{!cls && <span aria-hidden="true">{label(v)}</span>}</button>)}</div></section>;
  const head = (l: Look) => <svg viewBox="8 0 84 84" aria-hidden="true"><Bust look={l} /></svg>, dot = (c: string) => <i style={{ background: c }}><Icon n="check" size={20} /></i>;
  return <main class="st-create"><Orbit><p class="st-turnhint">{t('hero_turn')}</p></Orbit><div class="st-create-panel" ref={panel}>
    <header><Face who="hero" look={look} size={3.25} /><div><h1>{t('hero_title')}</h1><p dir="auto">{name}</p></div><button type="button" class="st-mix" onClick={() => onChange(mixed())}><Glyph n="dice" size={22} /><span>{t('hero_random')}</span></button></header>
    <div class="st-groups" role="tablist" aria-label={t('hero_title')}>{GROUPS.map(([g, ic]) => <button key={g} type="button" role="tab" aria-selected={g === group} onClick={() => setGroup(g)}><Glyph n={ic} size={24} /><span>{t(`g_${g}`)}</span></button>)}</div>
    <div class="st-create-body" role="tabpanel" aria-label={t(`g_${group}`)} key={group}>
      {group === 'body' && <>{row('body', ['a', 'b'] as const, v => t(`body_${v}`), l => head(forBody(l)))}{row('skin', SIX, v => t('skin_n', { n: fmt.num(v + 1) }), l => dot(SKIN[l.skin]), 'st-dots')}{row('glasses', [false, true] as const, v => t(v ? 'glasses_1' : 'glasses_0'), l => head(l))}</>}
      {group === 'hair' && <>{row('hair', all, v => t(v === 5 ? `hair_5${look.body}` : `hair_${v}`), l => head(l))}{row('hairColour', [0, 1, 2, 3] as const, v => t(`hairColour_${v}`), l => dot(HAIR[l.hairColour]), 'st-dots')}{row('beard', look.hair === 6 ? [2] as const : [0, 1, 2] as const, v => t(`beard_${v}`), l => head(l))}</>}
      {group === 'clothes' && <>{row('outfit', all, v => t(`outfit_${v}`), l => <Garment look={l} />)}{row('colour', SIX, v => t(`colour_${v}`), l => dot(CLOTH[l.colour]), 'st-dots')}</>}
    </div>
    <footer><Btn look="go" onClick={onDone}>{t('hero_go')}</Btn></footer>
  </div></main>;
}
