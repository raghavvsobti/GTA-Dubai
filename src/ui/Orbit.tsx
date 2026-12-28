import { useEffect, useRef } from 'preact/hooks';
import type { CarSpec } from '../game/api';
import { CarArt } from './CarArt';
import { useSize, useUi } from './ctx';

/** A clear area below this height has no room for a car. */
const MIN_STAGE = 90;
/** Finger spread that equals one zoom step. */
const PINCH = Math.log(1.1);

/** Sends drag, wheel and pinch to the arc-rotate camera. Controls drawn above this layer get the pointer first. */
export function Orbit({ cls = '', children }: { cls?: string; children?: preact.ComponentChildren }) {
  const { api } = useUi(), held = useRef(new Map<number, { x: number; y: number }>());
  const spread = () => { const [a, b] = [...held.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  const move = (e: PointerEvent) => {
    const h = held.current, p = h.get(e.pointerId); if (!p) return;
    const was = h.size === 2 ? spread() : 0, dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (h.size === 1) api.orbit(dx, dy); else if (was) api.orbit(0, 0, Math.log(spread() / was) / PINCH);
  };
  const lift = (e: PointerEvent) => { held.current.delete(e.pointerId); };
  return <div class={`orbit ${cls}`} onPointerDown={e => { if (e.button || document.pointerLockElement) return; e.currentTarget.setPointerCapture(e.pointerId); held.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift}
    onWheel={e => { e.preventDefault(); const lines = e.deltaMode ? 33 : 1; api.orbit(0, 0, Math.max(-3, Math.min(3, -e.deltaY * lines / 100))); }}>{children}</div>;
}

let gl: boolean | undefined;
export function hasWebGL() {
  if (gl === undefined) { const c = document.createElement('canvas').getContext('webgl2'); gl = !!c; c?.getExtension('WEBGL_lose_context')?.loseContext(); }
  return gl;
}

/** A see-through area. The game canvas behind it shows the real car, centred here. */
export function Stage({ car, colour, cls }: { car: CarSpec; colour: string; cls: string }) {
  const { api } = useUi(), [box, size] = useSize<HTMLDivElement>(), room = size.h >= MIN_STAGE;
  useEffect(() => {
    if (!room) { api.stage(null); return; }
    const r = box.current!.getBoundingClientRect(); api.stage(car.id, colour, (r.left + r.width / 2) / innerWidth, (r.top + r.height / 2) / innerHeight, r.width / innerWidth, r.height / innerHeight);
  }, [car.id, colour, size.w, size.h]);
  useEffect(() => () => api.stage(null), []);
  return <div class={cls} ref={box}>{room && <Orbit>{!hasWebGL() && <CarArt category={car.category} colour={colour} />}</Orbit>}</div>;
}
