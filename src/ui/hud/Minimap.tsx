import { useRef } from 'preact/hooks';
import { useFrame, useSize, useStore, useUi } from '../ctx';
import { MAP, RoadTiles, type Cam } from '../map/tiles';

/** Moving map next to the driver. Redraws at half frame rate and only when the car moved. */
export function Minimap() {
  const { api, tr, open, settings } = useUi(), [box, size] = useSize<HTMLButtonElement>(), canvas = useRef<HTMLCanvasElement>(null), last = useRef({ x: 0, y: 0, h: 0, t: 0, done: false, key: '' }), route = useStore(api.activeRoute);
  useFrame(now => {
    const c = canvas.current, g = api.graph, h = api.hud, l = last.current; if (!c || !g || !size.w || now - l.t < 32) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), key = `${size.w}${size.h}${settings.minimap}${route?.length ?? 0}${!!h.nav?.hidden}`;
    if (l.done && l.key === key && Math.abs(h.x - l.x) + Math.abs(h.y - l.y) < .4 && Math.abs(h.heading - l.h) < .004 && !h.traffic.length) return;
    if (l.key !== key) { c.width = size.w * dpr; c.height = size.h * dpr; }
    const up = settings.minimap === 'heading', rot = up ? h.heading - Math.PI / 2 : 0, k = Math.max(.17, .42 - Math.abs(h.speed) * .0019), ctx = c.getContext('2d', { alpha: false })!, ahead = up ? size.h * .2 / k : 0;
    const cam: Cam = { x: h.x + Math.cos(h.heading) * ahead, y: h.y + Math.sin(h.heading) * ahead, k, rot };
    const done = RoadTiles.of(g).draw(ctx, cam, size.w, size.h, dpr, 3);
    const s = k * dpr, px = (x: number) => (x - cam.x) * s, py = (y: number) => (cam.y - y) * s;
    ctx.setTransform(1, 0, 0, 1, c.width / 2, c.height / 2); ctx.rotate(rot); ctx.lineJoin = ctx.lineCap = 'round';
    if (route && !h.nav?.hidden) {
      const { line } = route, reach = Math.hypot(size.w, size.h) / k; ctx.beginPath(); let pen = false;
      for (let i = 0; i < line.length; i += 2) { const near = Math.abs(line[i] - cam.x) < reach && Math.abs(line[i + 1] - cam.y) < reach; if (near) { if (pen) ctx.lineTo(px(line[i]), py(line[i + 1])); else ctx.moveTo(px(line[i]), py(line[i + 1])); } pen = near; }
      ctx.lineWidth = 9 * dpr; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.lineWidth = 5.5 * dpr; ctx.strokeStyle = MAP.route; ctx.stroke();
    }
    ctx.fillStyle = '#d5e2de'; for (const t of h.traffic) { ctx.beginPath(); ctx.arc(px(t.x), py(t.y), 2.4 * dpr, 0, 7); ctx.fill(); }
    ctx.translate(px(h.x), py(h.y)); ctx.rotate(Math.PI / 2 - h.heading); ctx.scale(dpr, dpr);
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4.5); ctx.lineTo(-8, 9); ctx.closePath(); ctx.lineWidth = 4; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fill();
    Object.assign(l, { x: h.x, y: h.y, h: h.heading, t: now, done, key });
  }, [settings.minimap, route, size]);
  return <button class="minimap" ref={box} aria-label={tr('act_map')} onClick={() => { api.pause(); open('map'); }}><canvas ref={canvas} /></button>;
}
