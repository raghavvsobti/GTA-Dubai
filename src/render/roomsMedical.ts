/** What moves in the medical centre and at the identity counter: the token board, the lamp of the X-ray room, the finger scanner. Pictures are drawn here, so no real logo or form appears. */
import type * as THREE from 'three';
import type { Panel, Room } from './rooms';
import type { RoomScript } from './roomActs';

const INK = '#17302f', TEAL = '#1f6f73', PALE = '#eef4f2', CORAL = '#d9694a', GREEN = '#2fae6b', FONT = "'Readex Pro Variable', 'Readex Pro', sans-serif";
type G = CanvasRenderingContext2D;
const text = (g: G, s: string, x: number, y: number, size: number, col = INK, w = 500, align: CanvasTextAlign = 'left') => { g.font = `${w} ${size}px ${FONT}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.direction = /[\u0600-\u06ff]/.test(s) ? 'rtl' : 'ltr'; g.fillText(s, x, y); };
const box = (g: G, x: number, y: number, w: number, h: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
/** Draws at once, and again when the letters have arrived. */
function live(r: Room, name: string, w: number, h: number, draw: (g: G, w: number, h: number) => void) {
  const p: Panel | null = r.panel(name, w, h); let gone = false; const go = () => { if (!p || gone) return; p.g.save(); p.g.clearRect(0, 0, w, h); draw(p.g, w, h); p.g.restore(); p.show(); };
  go(); void document.fonts?.load(`500 40px ${FONT}`, 'Aع').then(go, () => {}); return { go, end() { gone = true; } };
}
/** Shows or hides all parts of one thing: the build names them <thing>_<material>. */
const show = (r: Room, thing: string, on: boolean) => { for (const [n, o] of r.nodes) if (n.startsWith(thing + '_')) o.visible = on; };
const paint = (r: Room, mat: string, col: number, power = 1) => { const m = r.mats.get(mat) as THREE.MeshBasicMaterial | undefined; m?.color.set(col).multiplyScalar(power); };
/** Quiet office program for the screens nobody reads. */
const office = (g: G, w: number, h: number) => { g.fillStyle = '#dfe7e6'; g.fillRect(0, 0, w, h); g.fillStyle = TEAL; g.fillRect(0, 0, w, h * .09); box(g, w * .03, h * .14, w * .22, h * .8, 8, '#fff'); box(g, w * .28, h * .14, w * .69, h * .3, 8, '#fff'); box(g, w * .28, h * .48, w * .69, h * .46, 8, '#fff'); box(g, w * .31, h * .18, w * .11, h * .22, 6, '#b9c8c6'); for (let i = 0; i < 4; i++) box(g, w * .45, h * (.19 + i * .055), w * (.42 - i * .07), h * .022, 3, '#93a8a5'); for (let i = 0; i < 9; i++) { box(g, w * .05, h * (.19 + i * .08), w * (.1 + .015 * (i * 7 % 5)), h * .024, 3, i === 2 ? CORAL : '#a9bab7'); } for (let i = 0; i < 6; i++) { box(g, w * .31, h * (.53 + i * .066), w * .2, h * .024, 3, '#a9bab7'); box(g, w * .56, h * (.53 + i * .066), w * (.12 + .03 * (i * 5 % 4)), h * .024, 3, '#c6d2d0'); box(g, w * .87, h * (.525 + i * .066), w * .06, h * .034, 6, i < 4 ? GREEN : '#d9a441'); } };

export function medicalHall(r: Room): RoomScript {
  let now = 209, mine = false, t = 0, give = -1; show(r, 'papers', false); const at = (n: number) => 1 + n % 3;
  const board = live(r, 'token', 1280, 724, (g, w, h) => {
    g.fillStyle = '#0f2c2e'; g.fillRect(0, 0, w, h); g.fillStyle = TEAL; g.fillRect(0, 0, w, 116); text(g, 'Now serving', 48, 60, 54, '#fff', 500); text(g, 'الرقم الحالي', w - 48, 60, 58, '#cfe6e2', 500, 'right'); const hot = now === 214;
    box(g, 40, 150, 740, h - 190, 28, hot ? CORAL : '#173d40'); text(g, String(now), 410, 360, 330, '#fff', 600, 'center'); text(g, `Counter ${at(now)}`, 84, h - 100, 60, '#fff', 500); text(g, `نافذة ${at(now)}`, 736, h - 100, 60, '#fff', 500, 'right');
    for (let i = 0; i < 4; i++) { const n = now - 1 - i, y = 150 + i * 134; box(g, 810, y, w - 850, 114, 20, '#14373a'); text(g, String(n), 844, y + 59, 74, '#bcd6d2', 500); text(g, `${at(n)}`, w - 76, y + 59, 66, '#7fb3ab', 500, 'right'); }
  });
  const kiosk = live(r, 'kiosk', 640, 660, (g, w, h) => {
    g.fillStyle = PALE; g.fillRect(0, 0, w, h); g.fillStyle = TEAL; g.fillRect(0, 0, w, 110); text(g, 'Welcome', 36, 56, 48, '#fff', 500); text(g, 'أهلاً', w - 36, 56, 52, '#fff', 500, 'right');
    if (mine) { text(g, 'Your number', w / 2, 190, 48, INK, 500, 'center'); text(g, '214', w / 2, 350, 220, CORAL, 600, 'center'); text(g, 'رقمك', w / 2, 510, 60, TEAL, 500, 'center'); } else for (const [i, e, a] of [[0, 'New visa', 'تأشيرة جديدة'], [1, 'Renewal', 'تجديد'], [2, 'Results', 'النتائج']] as const) { box(g, 36, 144 + i * 168, w - 72, 142, 22, i ? '#fff' : CORAL); text(g, e, 68, 218 + i * 168, 46, i ? INK : '#fff', 500); text(g, a, w - 68, 218 + i * 168, 46, i ? TEAL : '#fff', 500, 'right'); }
  });
  const desk = live(r, 'desk', 768, 448, office), counters = [1, 2, 3].map(c => live(r, 'c' + c, 512, 352, (g, w, h) => { g.fillStyle = '#0f2c2e'; g.fillRect(0, 0, w, h); let n = now; while (at(n) !== c) n--; const hot = n === 214; if (hot) { g.fillStyle = CORAL; g.fillRect(0, 0, w, h); } text(g, String(c), 34, 60, 70, hot ? '#fff' : '#7fb3ab', 600); text(g, String(n), w / 2, 208, 190, '#fff', 600, 'center'); }));
  const all = () => { board.go(); counters.forEach(c => c.go()); };
  return { act(s) { if (s === 'token') { mine = true; t = 1.6; kiosk.go(); } else if (s === 'form') { give = .5; if (now < 214) { now = 214; all(); } } }, step(dt) { if (give > 0 && (give -= dt) <= 0) show(r, 'papers', true); if (mine && now < 214 && (t -= dt) < 0) { now++; t = .8; all(); } }, close() { for (const p of [board, kiosk, desk, ...counters]) p.end(); } };
}

export function bloodRoom(r: Room): RoomScript {
  show(r, 'band', false); show(r, 'plaster', false); const lab = live(r, 'lab', 640, 396, office); let wait = -1;
  return { act(s) { if (s === 'tourniquet') wait = .9; else if (s === 'plaster') { show(r, 'band', false); show(r, 'plaster', true); } }, step(dt) { if (wait > 0 && (wait -= dt) <= 0) show(r, 'band', true); }, close() { lab.end(); } };
}

/** Ribs, spine and heart as soft light shapes. Drawn, not a picture of a person. */
function chest(g: G, w: number, h: number) {
  g.fillStyle = '#05080a'; g.fillRect(0, 0, w, h); const x = w / 2, u = h / 100; g.save(); g.translate(x, h * .08); g.scale(u, u); g.filter = 'blur(1.6px)'; g.fillStyle = '#6b757a'; g.beginPath(); g.moveTo(-9, 0); g.bezierCurveTo(-34, 6, -40, 14, -38, 88); g.lineTo(38, 88); g.bezierCurveTo(40, 14, 34, 6, 9, 0); g.fill(); g.fillStyle = '#12171a';
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 7, 9); g.bezierCurveTo(s * 26, 6, s * 32, 40, s * 31, 68); g.bezierCurveTo(s * 24, 60, s * 14, 60, s * 6, 66); g.fill(); } g.fillStyle = '#b9c2c5'; g.beginPath(); g.ellipse(5, 52, 13, 15, .5, 0, 7); g.fill(); g.filter = 'blur(.5px)'; g.strokeStyle = 'rgba(205,215,218,.42)'; g.lineWidth = 2.1;
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 3, 8 + i * 6.6); g.bezierCurveTo(s * 20, 2 + i * 6.6, s * (27 + i * .6), 10 + i * 7, s * (30 - (i > 6 ? 3 : 0)), 20 + i * 6.8); g.stroke(); } g.fillStyle = 'rgba(225,232,234,.6)'; for (let i = 0; i < 13; i++) { g.beginPath(); g.roundRect(-3.2, 2 + i * 6.6, 6.4, 5.4, 1.4); g.fill(); } g.strokeStyle = 'rgba(225,232,234,.75)'; g.lineWidth = 2.6; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 4, 8); g.quadraticCurveTo(s * 16, 1, s * 31, 8); g.stroke(); } g.restore();
}
export function xrayRoom(r: Room): RoomScript {
  let on = 0, done = false; const lamp = live(r, 'warn', 512, 160, (g, w, h) => { g.fillStyle = on > 0 ? '#ff3b1c' : '#3a120b'; g.fillRect(0, 0, w, h); text(g, 'X-RAY ON', 28, h / 2 + 4, 54, on > 0 ? '#fff' : '#7a2c1e', 600); text(g, 'الأشعة', w - 26, h / 2, 50, on > 0 ? '#fff' : '#7a2c1e', 600, 'right'); });
  const wall = live(r, 'wall', 1100, 628, (g, w, h) => {
    g.fillStyle = on > 0 ? CORAL : done ? '#1d6b50' : '#17343f'; g.fillRect(0, 0, w, h); const [e, a] = on > 0 ? ['Hold your breath', 'احبس نفسك'] : done ? ['Thank you', 'شكراً'] : ['Chest to the plate', 'الصدر على اللوح']; text(g, e, 60, h * .74, 78, '#fff', 500); text(g, a, w - 60, h * .90, 78, '#d5e8e6', 500, 'right');
    g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 16; g.lineCap = 'round'; const x = w / 2 - 40, y = h * .16; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); g.beginPath(); g.roundRect(x - 36, y + 46, 72, 180, 30); g.fill(); g.beginPath(); g.moveTo(x + 24, y + 70); g.lineTo(x + 62, y + 130); g.lineTo(x + 92, y + 96); g.stroke(); g.beginPath(); g.roundRect(x + 100, y + 16, 20, 150, 6); g.fill();
  });
  const con = live(r, 'console', 736, 448, (g, w, h) => { office(g, w, h); g.save(); g.beginPath(); g.rect(w * .28, h * .14, w * .69, h * .8); g.clip(); g.fillStyle = '#05080a'; g.fillRect(w * .28, h * .14, w * .69, h * .8); if (done) { g.translate(w * .36, h * .14); chest(g, w * .53, h * .8); } g.restore(); });
  const tube = live(r, 'tube', 420, 280, (g, w, h) => { g.fillStyle = '#0c1b22'; g.fillRect(0, 0, w, h); text(g, '180 cm', w / 2, h * .36, 78, '#9fe0d2', 500, 'center'); text(g, on > 0 ? 'READY' : 'CHEST', w / 2, h * .72, 58, on > 0 ? '#ff9c7a' : '#fff', 500, 'center'); });
  const all = () => { lamp.go(); wall.go(); con.go(); tube.go(); };
  return { act(s) { if (s === 'hold') { on = 4.4; all(); } else if (s === 'done') { on = 0; done = true; all(); } }, step(dt) { if (on > 0 && (on -= dt) <= 0) { on = 0; done = true; all(); } }, close() { for (const p of [lamp, wall, con, tube]) p.end(); } };
}

export function idCounter(r: Room): RoomScript {
  /** which prints are taken: 0..5, and the word below them */ let n = 0, word: 'idle' | 'read' | 'again' | 'ok' = 'idle', tries = 0, t = -1, ink = -1, flash = 0;
  show(r, 'pass', false); show(r, 'idcard', false);
  const P = [[150, 236, -9], [262, 160, -3], [376, 152, 3], [488, 214, 9], [660, 330, 28]] as const;
  const scan = live(r, 'scan', 852, 552, (g, w, h) => {
    g.fillStyle = '#0e2527'; g.fillRect(0, 0, w, h); const c = word === 'ok' ? GREEN : word === 'again' ? '#d99a2b' : TEAL; g.fillStyle = c; g.fillRect(0, h - 104, w, 104); const [e, a] = { idle: ['Right hand', 'اليد اليمنى'], read: n < 4 ? ['Four fingers', 'أربعة أصابع'] : ['Thumb', 'الإبهام'], again: ['Try again', 'حاول مرة أخرى'], ok: ['Complete', 'اكتمل'] }[word]; text(g, e, 36, h - 50, 50, '#fff', 500); text(g, a, w - 36, h - 50, 50, '#fff', 500, 'right');
    P.forEach(([x, y, d], i) => { const got = i < n, col = got ? word === 'again' && i < 2 ? '#e0a23a' : '#6fe0a8' : '#3c5f61'; g.save(); g.translate(x, y); g.rotate(d * Math.PI / 180); g.lineWidth = 5; g.strokeStyle = col; g.beginPath(); g.ellipse(0, 0, 50, 70, 0, 0, 7); g.stroke(); if (got) { g.lineWidth = 4; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(0, 6, 6 + k * 7, 9 + k * 9, 0, Math.PI * 1.02 - k * .06, Math.PI * 2.02 + k * .05); g.stroke(); } for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-26 + k * 22, 22); g.quadraticCurveTo(-24 + k * 20, 44, -16 + k * 16, 56); g.stroke(); } } g.restore(); });
  });
  const pad = live(r, 'pad', 640, 400, (g, w, h) => { g.fillStyle = '#e8eee9'; g.fillRect(0, 0, w, h); text(g, 'Sign here', 30, 44, 38, TEAL, 500); text(g, 'وقّع هنا', w - 30, 44, 40, TEAL, 500, 'right'); g.strokeStyle = '#9fb3ae'; g.lineWidth = 3; g.beginPath(); g.moveTo(50, 300); g.lineTo(w - 50, 300); g.stroke(); if (ink <= 0) return; g.strokeStyle = '#1b2c4c'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= 160 * Math.min(1, ink); i++) { const u = i / 160, x = 110 + u * 400 + 26 * Math.sin(u * 34), y = 240 - 62 * Math.sin(u * 34 + 1.2) * (1 - u * .72) - 20 * Math.sin(u * 9); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); });
  const desk = live(r, 'desk', 768, 448, office), queue = live(r, 'queue', 1100, 625, (g, w, h) => { g.fillStyle = '#0f2c2e'; g.fillRect(0, 0, w, h); g.fillStyle = TEAL; g.fillRect(0, 0, w, 110); text(g, 'Now serving', 44, 58, 52, '#fff', 500); text(g, 'الرقم الحالي', w - 44, 58, 54, '#cfe6e2', 500, 'right'); for (let i = 0; i < 3; i++) { box(g, 36, 142 + i * 156, w - 72, 134, 22, i === 1 ? CORAL : '#173d40'); text(g, 'B ' + (61 + i), 80, 212 + i * 156, 92, '#fff', 600); text(g, String(i + 1), w - 90, 212 + i * 156, 92, '#fff', 600, 'right'); } });
  const places = [1, 2, 3].map(c => live(r, 'c' + c, 620, 310, (g, w, h) => { g.fillStyle = c === 2 ? CORAL : '#0f2c2e'; g.fillRect(0, 0, w, h); text(g, String(c), 40, h / 2 + 4, 170, '#fff', 600); text(g, 'B ' + (60 + c), w - 40, h / 2 + 4, 120, '#fff', 500, 'right'); }));
  const lights = () => { for (let i = 1; i <= 5; i++) paint(r, 'emit_dot' + i, i <= n ? word === 'again' ? 0xffa030 : 0x38ff8c : 0x123018, i <= n ? 1.8 : 1); paint(r, 'emit_glass', word === 'read' ? 0x1fdc7a : word === 'again' ? 0x7a4408 : word === 'ok' ? 0x1c7c48 : 0x0b2a16, word === 'read' ? 1.5 : 1); };
  const set = (k: number, w: typeof word) => { n = k; word = w; scan.go(); lights(); }; lights();
  return {
    act(s) {
      const f = /^fingers-(\d)$/.exec(s); if (f) { t = -1; set(+f[1], +f[1] >= 5 ? 'ok' : 'read'); } else if (s === 'fingers') { tries++; t = 0; set(0, 'read'); } else if (s === 'cream') set(0, 'idle'); else if (s === 'passport') show(r, 'pass', true); else if (s === 'card') show(r, 'idcard', true); else if (s === 'keep') { show(r, 'idcard', false); show(r, 'pass', false); }
      else if (s === 'look') flash = 1.5; else if (s === 'sign') ink = 0;
    },
    step(dt) {
      // four fingers one after the other, then the thumb, then the answer. The first try fails, dry hands do that.
      if (t >= 0) { t += dt; const k = t < .7 ? 0 : t < 1.9 ? Math.min(4, 1 + Math.floor((t - .7) / .22)) : t < 2.7 ? 4 : 5; if (k !== n) set(k, 'read'); if (t >= 1.9 && t - dt < 1.9) r.cue?.('hand-thumb'); if (t > 3.3) { t = -1; set(5, tries < 2 ? 'again' : 'ok'); } }
      if (ink >= 0 && ink < 1) { ink = Math.min(1, ink + dt / 1.6); pad.go(); }
      if (flash > 0) { flash = Math.max(0, flash - dt); const on = flash > .55 && flash < .72; r.dim = on ? 1.5 : 1; paint(r, 'emit_ring', 0xffffff, on ? 9 : flash > .72 ? 2.6 : 1.4); }
    },
    close() { for (const p of [scan, pad, desk, queue, ...places]) p.end(); },
  };
}
