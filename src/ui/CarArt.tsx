import type { CarSpec } from '../game/api';

/** Side profile, front to the left, on a 220 by 80 grid. Heights are y values, smaller is higher. */
interface Shape { x0: number; x1: number; belt: number; nose: number; hood: number; roofA: number; roofB: number; top: number; deck: number; deckY: number; sill: number; r: number; wheels: [number, number]; bed?: number }
const SHAPES: Record<CarSpec['category'], Shape> = {
  compact: { x0: 38, x1: 176, belt: 37, nose: 43, hood: 68, roofA: 92, roofB: 150, top: 17, deck: 170, deckY: 36, sill: 62, r: 12, wheels: [62, 152] },
  sedan: { x0: 18, x1: 202, belt: 39, nose: 45, hood: 66, roofA: 94, roofB: 138, top: 20, deck: 172, deckY: 38, sill: 62, r: 12.5, wheels: [50, 166] },
  suv: { x0: 22, x1: 198, belt: 33, nose: 38, hood: 62, roofA: 84, roofB: 172, top: 9, deck: 190, deckY: 33, sill: 61, r: 14.5, wheels: [53, 164] },
  luxury: { x0: 10, x1: 211, belt: 38, nose: 42, hood: 72, roofA: 100, roofB: 148, top: 18, deck: 184, deckY: 37, sill: 62, r: 13.5, wheels: [44, 172] },
  sports: { x0: 16, x1: 204, belt: 43, nose: 50, hood: 72, roofA: 104, roofB: 130, top: 27, deck: 190, deckY: 40, sill: 63, r: 13.5, wheels: [48, 168] },
  pickup: { x0: 14, x1: 208, belt: 34, nose: 38, hood: 58, roofA: 78, roofB: 122, top: 11, deck: 130, deckY: 34, sill: 60, r: 15, wheels: [47, 168], bed: 134 },
  ev: { x0: 24, x1: 196, belt: 38, nose: 46, hood: 56, roofA: 90, roofB: 142, top: 17, deck: 186, deckY: 37, sill: 62, r: 14, wheels: [54, 164] },
};

export function CarArt({ category, colour }: { category: CarSpec['category']; colour: string }) {
  const s = SHAPES[category], [f, b] = s.wheels, roof = `C${s.hood + 12} ${s.belt - 8} ${s.roofA - 8} ${s.top + 2} ${s.roofA + 4} ${s.top}`;
  const body = `M${s.x0 + 4} ${s.sill}Q${s.x0 - 2} ${s.sill - 4} ${s.x0} ${s.nose + 4}Q${s.x0 + 1} ${s.nose - 1} ${s.x0 + 10} ${s.nose - 2}Q${s.hood - 18} ${s.belt - 1} ${s.hood} ${s.belt}${roof}L${s.roofB} ${s.top + 1}Q${s.roofB + 7} ${s.top + 2} ${s.deck} ${s.deckY}L${s.x1 - 4} ${s.deckY + 1}Q${s.x1 + 1} ${s.deckY + 3} ${s.x1} ${s.sill - 6}Q${s.x1} ${s.sill} ${s.x1 - 6} ${s.sill}Z`;
  const glass = `M${s.hood + 10} ${s.belt - 1}C${s.hood + 18} ${s.belt - 7} ${s.roofA - 3} ${s.top + 5} ${s.roofA + 6} ${s.top + 4}L${s.roofB - 2} ${s.top + 5}Q${s.roofB + 2} ${s.top + 6} ${s.deck - 9} ${s.deckY - 1}Z`, pillar = (s.roofA + s.roofB) / 2 + 4;
  return <svg class="car-art" viewBox="0 0 220 80" aria-hidden="true">
    <ellipse cx="110" cy="75" rx="100" ry="4" fill="#0b2a33" opacity=".22" /><path d={body} fill={colour} stroke="#0b2a33" stroke-opacity=".35" />
    <path d={`M${s.x0 + 2} ${s.belt + 9}Q110 ${s.belt + 3} ${s.x1 - 1} ${s.deckY + 9}L${s.x1} ${s.sill - 4}Q110 ${s.sill - 12} ${s.x0 + 2} ${s.sill - 4}Z`} fill="#0b2a33" opacity=".13" />
    <path d={glass} fill="#12323c" /><path d={`M${pillar} ${s.top + 3}V${s.belt}`} stroke={colour} stroke-width="4" /><path d={`M${pillar} ${s.belt + 2}V${s.sill - 4}M${s.hood + 14} ${s.belt + 3}V${s.sill - 5}`} stroke="#0b2a33" stroke-opacity=".3" fill="none" />
    {s.bed && <path d={`M${s.bed} ${s.deckY + 4}H${s.x1 - 4}`} stroke="#0b2a33" stroke-opacity=".4" stroke-width="2" />}
    <path d={`M${s.x0 + 2} ${s.nose + 4}l9-2 3 4-12 2z`} fill="#fff6da" /><path d={`M${s.x1 - 1} ${s.deckY + 6}l-8 0v4h8z`} fill="#c8392c" />
    {[f, b].map(x => <g key={x}><circle cx={x} cy={75 - s.r} r={s.r + 2.5} fill="#0b2a33" opacity=".85" /><circle cx={x} cy={75 - s.r} r={s.r} fill="#1b2529" /><circle cx={x} cy={75 - s.r} r={s.r * .62} fill="#c4ccc8" /><path d={`M${x - s.r * .55} ${75 - s.r}h${s.r * 1.1}M${x} ${75 - s.r * 1.55}v${s.r * 1.1}`} stroke="#5b6a6c" stroke-width="2" /></g>)}
  </svg>;
}
