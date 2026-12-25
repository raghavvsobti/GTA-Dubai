import { actorAt, egoAt, inSpan, LANE, type Actor, type Clip } from '../../game/theory/clips';

/** Draws a hazard clip from the driver's seat with plain canvas shapes. x right, y up, z forward, in metres. The camera sits at 0 and looks along z. */
type P3 = [x: number, y: number, z: number];
type RGB = [number, number, number];
const NEAR = .6, EYE = 1.32, SEAT = -.35, MARK = '#f4f4ec';
const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const css = (c: RGB) => `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0})`, times = (c: RGB, k: number): RGB => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
const SKY = { day: { top: '#7fb2d3', low: '#e6e2d2', haze: '#dcd8c8', thick: .0042, light: 1 }, fog: { top: '#c3c8c8', low: '#d3d6d4', haze: '#cfd2d0', thick: .034, light: .93 }, dusk: { top: '#2b3a5a', low: '#e39a68', haze: '#8f7272', thick: .005, light: .62 } } as const;

export function drawClip(g: CanvasRenderingContext2D, W: number, H: number, c: Clip, t: number) {
  const sky = SKY[c.sky], haze = rgb(sky.haze), F = W * 1.1, hy = H * .43, ego = egoAt(c, t), nod = 0, wide = c.lanes * LANE, left = -(c.own + .5) * LANE, right = left + wide, far = left - c.against * LANE;
  const tone = (h: string | RGB, z: number, k = 1): string => css(mix(times(typeof h === 'string' ? rgb(h) : h, sky.light * k), haze, 1 - Math.exp(-Math.max(0, z) * sky.thick)));
  const px = (p: P3): [number, number] => [W / 2 + F * (p[0] - SEAT) / p[2], hy + nod - F * (p[1] - EYE) / p[2]];
  /** A flat shape, cut off at the plane just in front of the camera. */
  const poly = (pts: P3[], fill: string) => {
    const out: P3[] = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], ia = a[2] >= NEAR, ib = b[2] >= NEAR; if (ia) out.push(a); if (ia !== ib) { const k = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR]); } }
    if (out.length < 3) return; g.fillStyle = fill; g.beginPath(); out.forEach((p, i) => { const [x, y] = px(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill();
  };
  const flat = (x0: number, x1: number, z0: number, z1: number, col: string, y = 0) => { if (z1 > NEAR) poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], tone(col, (Math.max(z0, 0) + z1) / 2)); };

  // Sky and ground
  let q = g.createLinearGradient(0, 0, 0, hy); q.addColorStop(0, sky.top); q.addColorStop(1, sky.low); g.fillStyle = q; g.fillRect(0, 0, W, hy + 1);
  if (c.sky !== 'fog') { g.fillStyle = css(mix(haze, rgb(sky.low), .35)); const n = c.scene === 'desert' ? 0 : 26; for (let i = 0; i < n; i++) { const w = W * (.012 + (i * 7 % 5) * .004), h = H * (.03 + (i * 37 % 11) * .009), x = W * ((i * .137 + .03) % 1); g.fillRect(x, hy - h, w, h + 1); } if (!n) { g.beginPath(); g.moveTo(0, hy); for (let i = 0; i <= 20; i++) g.lineTo(W * i / 20, hy - H * (.012 + .02 * (1 + Math.sin(i * 1.7)) * .5 + .012 * Math.sin(i * .6))); g.lineTo(W, hy); g.fill(); } }
  const land = c.scene === 'highway' ? '#cdbf9f' : c.scene === 'desert' ? '#d9bf8c' : '#c9bfa8', bands = [0, 3, 5, 7, 9, 12, 15, 19, 24, 30, 38, 48, 60, 76, 96, 125, 165, 220, 340, 900];
  g.fillStyle = css(haze); g.fillRect(0, hy, W, H - hy);
  // One surface after the other over the full depth, so no seam of the ground shows through the road.
  const strip = (x0: number, x1: number, col: string) => { for (let i = bands.length - 1; i > 0; i--) flat(x0, x1, bands[i - 1], bands[i] * 1.03, col); };
  strip(-900, 900, land); if (c.scene === 'street') { strip(far - 3.2, far, '#b9b2a2'); strip(right, right + 5.6, '#b9b2a2'); } if (c.scene === 'highway') strip(right, right + 3, '#5a6266'); strip(far, right, '#50585c');
  for (const a of c.actors) if (a.k === 'side') { const z = a.path[0][2] - ego.z, right0 = a.path[0][1] === 1 ? right : -80; flat(right0, 80, z - 4, z + 4, '#50585c'); }

  // Paint on the road
  const free = (z: number) => !c.actors.some(a => a.k === 'side' && a.path[0][1] === 0 && Math.abs(z - a.path[0][2]) < 6.5), dash = (x: number, len: number, gap: number, col = MARK) => { const step = len + gap, z0 = Math.floor(ego.z / step) * step; for (let z = z0; z < ego.z + 130; z += step) if (free(z + len / 2)) flat(x - .07, x + .07, z - ego.z, z + len - ego.z + (gap ? 0 : .1), col); };
  const solid = (x: number, col = MARK) => strip(x - .07, x + .07, col);
  if (c.scene !== 'street') { solid(right - .12); solid(far + .12, c.against ? MARK : '#e0b23a'); } for (let i = 1; i < c.lanes; i++) dash(left + i * LANE, 3, 6); for (let i = 1; i < c.against; i++) dash(far + i * LANE, 3, 6); if (c.against) c.lanes > 1 ? dash(left, 2, 0, '#e0b23a') : dash(left, 3, 4.5);
  for (const a of c.actors) { const z = a.path[0][2] - ego.z; if (a.k === 'zebra') for (let x = far + .3; x < right - .3; x += 1) flat(x, x + .5, z - 1.7, z + 1.7, MARK); if (a.k === 'light') flat(left + .2, right - .2, z - 2.2, z - 1.8, MARK); }

  // Things that stand up, from far to near
  const jobs: [number, () => void][] = [], put = (z: number, f: () => void) => { if (z > -6 && z < 420) jobs.push([z, f]); };
  /** A box with its middle on the ground at x, z. Only the sides that face the camera are drawn. */
  const box = (x: number, z: number, h: number, l: number, w: number, y0: number, y1: number, col: string, o: { in?: number; dz?: number } = {}) => {
    const r = h * Math.PI / 180, S = Math.sin(r), C = Math.cos(r), n = o.in ?? 0, d = o.dz ?? 0, P = (a: number, b: number, y: number): P3 => { const k = y === y1 ? n : 0, aa = a * (l / 2 - k) + d, bb = b * (w / 2 - k * .35); return [x + aa * S + bb * C, y, z + aa * C - bb * S]; };
    const sides: [P3[], number][] = [[[P(-1, -1, y0), P(-1, 1, y0), P(-1, 1, y1), P(-1, -1, y1)], .78], [[P(1, 1, y0), P(1, -1, y0), P(1, -1, y1), P(1, 1, y1)], .9], [[P(-1, 1, y0), P(1, 1, y0), P(1, 1, y1), P(-1, 1, y1)], .66], [[P(1, -1, y0), P(-1, -1, y0), P(-1, -1, y1), P(1, -1, y1)], .94]];
    for (const [f, k] of sides) { const u = [f[1][0] - f[0][0], f[1][2] - f[0][2]], nx = -u[1], nz = u[0], cx = (f[0][0] + f[2][0]) / 2 - SEAT, cz = (f[0][2] + f[2][2]) / 2; if (nx * cx + nz * cz > 0) poly(f, tone(col, z, k)); }
    if (y1 < EYE) poly([P(-1, -1, y1), P(1, -1, y1), P(1, 1, y1), P(-1, 1, y1)], tone(col, z, 1.08));
  };
  /** A flat patch on the back (end -1) or front (end 1) of a vehicle. */
  const patch = (x: number, z: number, h: number, l: number, end: -1 | 1, b0: number, b1: number, y0: number, y1: number, fill: string) => { const r = h * Math.PI / 180, S = Math.sin(r), C = Math.cos(r), a = end * (l / 2 + .02), P = (b: number, y: number): P3 => [x + a * S + b * C, y, z + a * C - b * S]; if (-(P(0, 0)[2]) * C * end + -(P(0, 0)[0] - SEAT) * S * end > 0) poly([P(b0, y0), P(b1, y0), P(b1, y1), P(b0, y1)], fill); };
  const glow = (x: number, y: number, z: number, r: number, col: string, k = .8) => { if (z < NEAR) return; const [a, b] = px([x, y, z]), R = Math.max(2, r * F / z), v = g.createRadialGradient(a, b, 0, a, b, R); v.addColorStop(0, col); v.addColorStop(1, 'transparent'); g.globalAlpha = k * Math.exp(-z * sky.thick * .5); g.fillStyle = v; g.fillRect(a - R, b - R, R * 2, R * 2); g.globalAlpha = 1; };
  const blink = t * 1.5 % 1 < .5, dark = c.sky !== 'day';
  const lamps = (a: Actor, x: number, z: number, h: number, l: number, w: number, y: number) => {
    const br = inSpan(a.brake, t), hz = inSpan(a.hazard, t) && blink, rv = inSpan(a.reverse, t), r = h * Math.PI / 180, bz = z - Math.cos(r) * l / 2, bx = x - Math.sin(r) * l / 2;
    for (const s of [-1, 1]) { const b0 = s * w / 2 - (s > 0 ? .34 : 0), b1 = b0 + .34; patch(x, z, h, l, -1, b0, b1, y, y + .2, br ? '#ff2a1c' : tone(dark ? '#d0281c' : '#8c1f18', z)); if (hz) patch(x, z, h, l, -1, b0, b1, y - .02, y + .22, '#ffab1a'); if (rv) patch(x, z, h, l, -1, b0 * .7, b0 * .7 + .24, y - .02, y + .16, '#ffffff'); patch(x, z, h, l, 1, b0, b1, y - .05, y + .16, dark ? '#fff6d8' : tone('#eceade', z));
      const wx = bx + s * w * .42 * Math.cos(r), wz = bz - s * w * .42 * Math.sin(r); if (Math.abs(h) < 60) { if (br) glow(wx, y + .1, wz, .55, '#ff4a38', .7); else if (dark) glow(wx, y + .1, wz, .3, '#ff4a38', .5); if (hz) glow(wx, y + .1, wz, 1.1, '#ffb020', .95); } if (rv) glow(wx, y, wz, .5, '#ffffff', .8); if (dark && Math.abs(h) > 120) glow(x + s * w * .4, y, z - l / 2, .8, '#fff2c8', .8); }
  };
  const shadow = (x: number, z: number, h: number, l: number, w: number) => { const r = h * Math.PI / 180, S = Math.sin(r), C = Math.cos(r), P = (a: number, b: number): P3 => [x + a * S + b * C, .01, z + a * C - b * S]; g.globalAlpha = .32; poly([P(-l / 2 - .1, -w / 2 - .1), P(l / 2 + .1, -w / 2 - .1), P(l / 2 + .1, w / 2 + .1), P(-l / 2 - .1, w / 2 + .1)], '#10181b'); g.globalAlpha = 1; };
  const wheels = (x: number, z: number, h: number, l: number, w: number) => { for (const d of [-l * .31, l * .31]) box(x + d * Math.sin(h * Math.PI / 180), z + d * Math.cos(h * Math.PI / 180), h, .62, w + .02, 0, .6, '#1b2326'); };
  const vehicle = (a: Actor, x: number, z: number, h: number) => {
    const col = a.colour ?? '#c8c2b2';
    if (a.k === 'car') { shadow(x, z, h, 4.5, 1.8); wheels(x, z, h, 4.5, 1.76); box(x, z, h, 4.5, 1.8, .28, .92, col); box(x, z, h, 2.6, 1.62, .92, 1.44, '#25343a', { in: .42, dz: -.15 }); box(x, z, h, 1.75, 1.36, 1.44, 1.47, col, { dz: -.15 }); patch(x, z, h, 4.5, -1, -.27, .27, .42, .54, tone('#eceade', z)); lamps(a, x, z, h, 4.5, 1.8, .66); }
    else if (a.k === 'van') { shadow(x, z, h, 5.2, 2); wheels(x, z, h, 5.2, 1.92); box(x, z, h, 5.2, 1.98, .35, 2.3, col, { in: .12 }); patch(x, z, h, 5.12, -1, -.72, .72, 1.35, 2.02, tone('#25343a', z)); patch(x, z, h, 5.12, 1, -.8, .8, 1.3, 2.02, tone('#25343a', z)); lamps(a, x, z, h, 5.2, 1.98, .85); }
    else if (a.k === 'truck') { const s = Math.cos(h * Math.PI / 180); shadow(x, z, h, 9, 2.5); wheels(x, z, h, 9, 2.4); const cab = () => { box(x, z + 3.5 * s, h, 2, 2.4, .5, 2.9, '#3c5a62'); patch(x, z + 3.5 * s, h, 2, 1, -1, 1, 1.6, 2.6, tone('#25343a', z)); }, load = () => box(x, z - 1.1 * s, h, 6.8, 2.5, .9, 3.6, col); if (s > 0) { cab(); load(); } else { load(); cab(); } lamps(a, x, z, h, 9, 2.4, .65); }
    else if (a.k === 'pickup') { shadow(x, z, h, 5.2, 2); wheels(x, z, h, 5.2, 1.9); box(x, z + .9, h, 1.9, 1.75, 1, 1.75, '#25343a', { in: .2 }); box(x, z, h, 5.2, 1.95, .4, 1.05, col); if (!clipHas('load') || t < loadDrop) box(x + (t > loadDrop - 1.2 ? Math.sin(t * 22) * .06 : 0), z - 1.4, h, 1.2, 1.4, 1, 1.75, '#b98a4e'); lamps(a, x, z, h, 5.2, 1.95, .75); }
    else if (a.k === 'schoolbus') {
      shadow(x, z, h, 10, 2.5); wheels(x, z, h, 10, 2.4); box(x, z, h, 10, 2.5, .5, 3.1, '#f2b705'); patch(x, z, h, 10, -1, -.95, .95, 1.75, 2.55, tone('#25343a', z)); patch(x, z, h, 10, -1, -1.25, 1.25, 1.28, 1.36, tone('#1b2326', z)); patch(x, z, h, 10, -1, -1.25, 1.25, 1.52, 1.6, tone('#1b2326', z)); lamps(a, x, z, h, 10, 2.5, .8);
      if (inSpan(a.hazard, t)) for (const s of [-1, 1]) if ((t * 1.6 % 1 < .5) === (s < 0)) { patch(x, z, h, 10, -1, s * .95 - .16, s * .95 + .16, 2.68, 2.96, '#ff3420'); glow(x + s * .95, 2.82, z - 5, .9, '#ff5a40', .9); }
      if (a.sign && t > a.sign[0]) { const k = Math.min(1, (t - a.sign[0]) / .5), zs = z - 4.4; if (zs > NEAR) { const [sx, sy] = px([x - 1.25 - .55 * k, 1.75, zs]), R = .46 * F / zs; g.save(); g.translate(sx, sy); g.scale(Math.max(.1, k), 1); for (const [m, f] of [[1, '#ffffff'], [.88, '#c1121f']] as const) { g.fillStyle = f; g.beginPath(); for (let i = 0; i < 8; i++) { const u = (i + .5) * Math.PI / 4; g.lineTo(Math.cos(u) * R * m, Math.sin(u) * R * m); } g.fill(); } g.fillStyle = '#fff'; g.font = `700 ${R * .62}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', 0, R * .04); g.restore(); } }
    }
  };
  const loadDrop = c.actors.find(a => a.k === 'load')?.path[1][0] ?? 1e9, clipHas = (k: Actor['k']) => c.actors.some(a => a.k === k);
  /** A flat figure that faces the camera. The drawing runs in metres with its feet at 0, 0. */
  const figure = (x: number, z: number, f: (s: number) => void) => { if (z < 1) return; const [a, b] = px([x, 0, z]), s = F / z; g.save(); g.translate(a, b); g.scale(s, -s); g.lineCap = g.lineJoin = 'round'; f(s); g.restore(); };
  const limb = (w: number, col: string, ...p: number[]) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]); g.stroke(); }, dot = (x: number, y: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const body = (a: Actor, x: number, z: number, go: boolean, dir: number) => figure(x, z, () => {
    const k = a.k === 'child' ? .66 : 1, s = go ? Math.sin(t * (a.k === 'child' ? 13 : 7)) * .3 : .06, top = tone(a.k === 'worker' ? '#f07a1a' : a.colour ?? '#3f6f9c', z), leg = tone('#2b3338', z), skin = tone('#a8764e', z); g.scale(k * dir, k);
    limb(.16, leg, 0, .85, s * .6, .42, s, .04); limb(.16, leg, 0, .85, -s * .5, .42, -s, .04); limb(.34, top, 0, .92, .02, 1.36); limb(.1, top, .02, 1.42, -s * .8 + .08, 1.05); limb(.1, top, .02, 1.42, s * .8 + .1, 1.05); dot(.03, 1.67, .13, skin); g.fillStyle = tone('#1c1a18', z); g.beginPath(); g.arc(.02, 1.69, .135, 0, Math.PI); g.fill();
  });
  const camel = (x: number, z: number, go: boolean, dir: number) => figure(x, z, () => {
    const col = tone('#b48a54', z), d = tone('#94703f', z), s = go ? Math.sin(t * 4) * .22 : .04; g.scale(dir, 1); for (const [b, k, q2] of [[-.7, 1, d], [.6, -1, d], [-.5, -1, col], [.8, 1, col]] as const) limb(.15, q2, b, 1.2, b + s * k * .5, .6, b + s * k, .05);
    g.fillStyle = col; g.beginPath(); g.moveTo(-1.05, 1.25); g.quadraticCurveTo(-1.1, 1.75, -.55, 1.8); g.quadraticCurveTo(-.05, 2.45, .4, 1.78); g.quadraticCurveTo(1, 1.75, 1.05, 1.4); g.quadraticCurveTo(.9, 1.05, 0, 1.08); g.quadraticCurveTo(-.8, 1.05, -1.05, 1.25); g.fill(); limb(.24, col, .95, 1.5, 1.35, 1.35, 1.6, 1.8, 1.65, 2.15); limb(.2, col, 1.64, 2.18, 2, 2.1); limb(.07, d, -1.05, 1.5, -1.2, 1);
  });
  const rider = (a: Actor, x: number, z: number) => figure(x, z, () => {
    const blk = tone('#1b2326', z), col = tone(a.colour ?? '#f0b429', z); limb(.16, blk, 0, .08, 0, .6); limb(.4, blk, 0, .62, 0, .72); limb(.4, tone('#2f6fb0', z), 0, .95, 0, 1.38); limb(.11, tone('#2f6fb0', z), -.16, 1.36, -.36, 1.02); limb(.11, tone('#2f6fb0', z), .16, 1.36, .36, 1.02); g.fillStyle = col; g.fillRect(-.28, .84, .56, .56); g.strokeStyle = blk; g.lineWidth = .03; g.strokeRect(-.28, .84, .56, .56); dot(0, 1.62, .16, tone('#e8e6dc', z)); dot(0, .76, .07, '#ff3a28');
  });

  // Buildings, palms, lamps
  const gap = (z: number, side: number) => c.actors.some(a => a.k === 'side' && Math.abs(z - a.path[0][2]) < 15 && (side > 0 || a.path[0][1] === 0));
  if (c.scene === 'street') for (let i = Math.floor(ego.z / 17) - 1; i < ego.z / 17 + 14; i++) for (const s of [-1, 1]) {
    const z0 = i * 17 + 8, v = Math.abs(i * 31 + s * 7) % 5, h = 6 + v * 2.2, x = s > 0 ? right + 11 : far - 8.6, z = z0 - ego.z, col = ['#d8c7a4', '#cbb48c', '#e2d8c4', '#bfae93', '#d3bfa6'][v]; if (gap(z0, s) || z < -14) continue;
    put(z + 7, () => { box(x, z, 0, 13.5, 10, 0, h, col); const fx = s > 0 ? x - 5 - .02 : x + 5 + .02; for (let y = 1.6; y < h - 1; y += 2.9) for (let k = -4.8; k < 5; k += 3.2) poly([[fx, y, z + k], [fx, y, z + k + 1.6], [fx, y + 1.4, z + k + 1.6], [fx, y + 1.4, z + k]], dark && (i + k * 5 + y | 0) % 3 === 0 ? tone('#ffd98a', z * .4, 1.5) : tone('#4c5d63', z)); });
  }
  const palm = (x: number, z: number, q2: number) => put(z, () => figure(x, z, () => { limb(.24, tone('#8a6f4c', z), 0, 0, .1, 2.2, 0, 4.4 + q2); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; limb(.13, tone(i % 2 ? '#4d7a3a' : '#5f8d45', z), 0, 4.4 + q2, Math.cos(a) * 1.1, 5 + q2 + Math.sin(a) * .5, Math.cos(a) * 1.9, 4.2 + q2 + Math.sin(a) * .9); } }));
  if (c.scene === 'street') for (let i = Math.floor(ego.z / 23); i < ego.z / 23 + 7; i++) { const z = i * 23 + 15; if (!gap(z, 1)) palm(right + 4.6, z - ego.z, i % 3 * .3); if (!gap(z + 9, -1)) palm(far - 2.3, z + 9 - ego.z, i % 2 * .4); }
  if (c.scene === 'highway') for (let i = Math.floor(ego.z / 40); i < ego.z / 40 + 8; i++) { const z = i * 40 + 20 - ego.z; put(z, () => figure(far - .9, z, () => { limb(.16, tone('#8b979a', z), 0, 0, 0, 9.5, 1.8, 10.2); if (dark) dot(1.8, 10.15, .22, '#ffe2a8'); })); palm(right + 7, z + 12, i % 3 * .3); }
  if (c.scene === 'highway') for (let i = bands.length - 3; i > 0; i--) for (const x of [far - .4, right + 3.2]) { const a = Math.max(NEAR, bands[i - 1]), b = bands[i]; put(b, () => { poly([[x, .45, a], [x, .45, b], [x, .82, b], [x, .82, a]], tone('#aeb8ba', (a + b) / 2)); }); }
  if (c.scene === 'desert') for (let i = Math.floor(ego.z / 26); i < ego.z / 26 + 9; i++) { const z = i * 26 + 9 - ego.z, x = (i % 2 ? right + 5 + i * 7 % 9 : far - 5 - i * 5 % 9); put(z, () => figure(x, z, () => { for (let k = -2; k < 3; k++) limb(.1, tone('#7f8a4e', z), 0, 0, k * .32, .7 - Math.abs(k) * .12); })); }

  // Actors
  for (const a of c.actors) {
    if (a.k === 'side' || a.k === 'zebra') continue; const p = actorAt(a, t), z = p.z - ego.z, x = p.x, dir = p.h === -90 || a.path.length > 1 && a.path[a.path.length - 1][1] < a.path[0][1] ? -1 : 1;
    if (a.k === 'light') { put(z, () => figure(x - 1.6, z, () => { const go = inSpan(a.green, t); limb(.14, tone('#5b666a', z), 0, 0, 0, 2.4); g.fillStyle = '#10181b'; g.fillRect(-.24, 2.3, .48, 1.3); dot(0, 3.36, .16, go ? '#4a2622' : '#ff3b2f'); dot(0, 2.95, .16, '#4a3c1c'); dot(0, 2.54, .16, go ? '#2fe37a' : '#1e3a28'); })); continue; }
    if (a.k === 'ball') { if (t >= a.path[0][0]) put(z, () => figure(x, z, () => { const y = .2 + Math.abs(Math.sin(t * 5)) * .25; dot(0, y, .2, tone(a.colour ?? '#d9402f', z)); g.strokeStyle = '#fff'; g.lineWidth = .05; g.beginPath(); g.arc(0, y, .12, t * 5, t * 5 + 3); g.stroke(); })); continue; }
    if (a.k === 'load') { if (t >= loadDrop) put(z, () => { shadow(x, z, 20, 1.2, 1.4); const y = Math.max(0, 1 - (t - loadDrop) * 2.2); box(x, z, (t - loadDrop) * 30 + 10, 1.2, 1.4, y, y + .75, a.colour!); }); continue; }
    if (a.k === 'person' || a.k === 'child' || a.k === 'worker') { if (a.k !== 'child' || t >= a.path[0][0] - .3) put(z, () => body(a, x, z, p.moving, dir)); continue; }
    if (a.k === 'camel') { put(z, () => camel(x, z, p.moving, dir)); continue; } if (a.k === 'rider') { put(z, () => rider(a, x, z)); continue; }
    put(z, () => { vehicle(a, x, z, p.h); if (a.door && t >= a.door[0]) { const k = Math.min(1, (t - a.door[0]) / .7) * 1.1, hx = x - .9, hz = z + .7; poly([[hx, .35, hz], [hx - Math.sin(k) * 1.05, .35, hz - Math.cos(k) * 1.05], [hx - Math.sin(k) * 1, 1.35, hz - Math.cos(k) * 1], [hx, 1.38, hz]], tone(a.colour!, z, 1.25)); if (k > .8) figure(hx - .25, hz - .3 > 1 ? hz - .3 : 1, () => { limb(.15, tone('#2b3338', z), .2, .7, -.1, .4, -.12, .05); }); } });
  }
  for (const [, f] of jobs.sort((a, b) => b[0] - a[0])) f();

  // Our own car: bonnet, and the light of the lamps at dusk
  if (c.sky === 'dusk') { const v = g.createRadialGradient(W / 2, H * .78, 0, W / 2, H * .78, W * .42); v.addColorStop(0, 'rgb(255 236 190 / .2)'); v.addColorStop(1, 'transparent'); g.fillStyle = v; g.fillRect(0, hy, W, H - hy); }
  g.fillStyle = '#0f3d45'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * .985); g.quadraticCurveTo(W * .2, H * .905, W * .54, H * .9); g.quadraticCurveTo(W * .86, H * .905, W, H * .975); g.lineTo(W, H); g.fill(); g.strokeStyle = 'rgb(255 255 255 / .25)'; g.lineWidth = Math.max(1, H * .004); g.beginPath(); g.moveTo(0, H * .985); g.quadraticCurveTo(W * .2, H * .905, W * .54, H * .9); g.quadraticCurveTo(W * .86, H * .905, W, H * .975); g.stroke();
}
