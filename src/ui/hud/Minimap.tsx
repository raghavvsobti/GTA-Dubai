import { useEffect, useRef } from 'preact/hooks';
import { useFrame, useSize, useStore, useUi } from '../ctx';
import { drawDriveMap } from '../map/driveMap';
import { RoadTiles } from '../map/tiles';

/** Moving map next to the driver. Redraws at half frame rate and only when the car moved. */
export function Minimap() {
  const { api, tr, open, settings } = useUi(), [box, size] = useSize<HTMLButtonElement>(), canvas = useRef<HTMLCanvasElement>(null), last = useRef({ x: 0, y: 0, h: 0, t: 0, done: false, law: false, key: '' }), route = useStore(api.activeRoute);
  useEffect(() => { if (api.graph) RoadTiles.of(api.graph).warm(); }, [api.graph]);
  useFrame(now => {
    const c = canvas.current, g = api.graph, h = api.hud, l = last.current; if (!c || !g || !size.w || now - l.t < 32) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), key = `${size.w}${size.h}${settings.minimap}${route?.length ?? 0}${!!h.nav?.hidden}${h.marks?.length ?? 0}`, P = api.police;
    if (l.done && l.key === key && Math.abs(h.x - l.x) + Math.abs(h.y - l.y) < .4 && Math.abs(h.heading - l.h) < .004 && !h.traffic.length && !h.guide && !P.units.length && !P.zone && !P.blocks.length && !l.law) return;
    if (l.key !== key) { c.width = size.w * dpr; c.height = size.h * dpr; }
    const done = drawDriveMap(c.getContext('2d', { alpha: false })!, g, h, route?.line ?? null, size.w, size.h, dpr, settings.minimap === 'heading', 3, P);
    Object.assign(l, { x: h.x, y: h.y, h: h.heading, t: now, done, key, law: P.units.length > 0 || !!P.zone || P.blocks.length > 0 /* once more after they are gone */ });
  }, [settings.minimap, route, size]);
  return <button class="minimap" ref={box} aria-label={tr('act_map')} onClick={() => { api.pause(); open('map'); }}><canvas ref={canvas} /></button>;
}
