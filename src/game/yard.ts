import { boxHit, inside, type Controls, type Vehicle, type VehicleSpec } from '../core/vehicle';
import { EF } from '../core/types';
import { SOLID } from '../core/parked';
import { angle, type World } from '../core/world';
import type { PlacePoint } from './api';
import { bayState, type Bay, type Drive } from './drive';
import type { Text, YardTask } from './story/types';

/** The practice yard of the fictional Dunes Driving Institute. The plot is an empty piece of land in the map data. The yard is ours and is not on the real map. Sources and sizes: docs/YARD_TEST.md. */
export const YARD_AT: PlacePoint = { name: 'Dunes Driving Institute', ar: 'معهد الكثبان لتعليم القيادة', x: -5367, y: -12646, kind: 'school', district: 'Al Quoz Industrial Area 2' };
export const YARD = { length: 90, width: 55 } as const;
/** Our own limits. The doc says which ones follow a source. */
export const RULE = { fail: 4, brakeKmh: 30, brakeOver: 40, reaction: 1, stopM: 14, wetM: 4, roll: .3, rollFail: .5, stopLine: 1.5, hold: 1, hillHold: 2 } as const;
/** Seconds for each manoeuvre. */
export const LIMIT: Record<YardTask, number> = { angle: 120, garage: 180, parallel: 300, hill: 120, brake: 90 };
/** Changes between forward and reverse that cost nothing. */
export const MOVES: Record<YardTask, number> = { angle: 2, garage: 4, parallel: 5, hill: 9, brake: 9 };
/** The order in which the areas lie along the loop lane. */
export const ORDER: YardTask[] = ['angle', 'garage', 'parallel', 'hill', 'brake'];

// Plot ---------------------------------------------------------------------------------------------------------------------
/** x, y is the middle, h the heading of the long side, z the height of the level ground. The street is on the right side when you look along h, gap metres from the fence. */
export interface YardSite { x: number; y: number; h: number; z: number; gap: number; road: number }
const W2 = YARD.width / 2, L2 = YARD.length / 2;
export const toWorld = (s: YardSite, x: number, y: number): [number, number] => { const c = Math.cos(s.h), n = Math.sin(s.h); return [s.x + c * x - n * y, s.y + n * x + c * y]; };
export const toLocal = (s: YardSite, x: number, y: number): [number, number] => { const c = Math.cos(s.h), n = Math.sin(s.h), dx = x - s.x, dy = y - s.y; return [dx * c + dy * n, -dx * n + dy * c]; };

/** Finds a flat, empty plot beside a small street, as near to the point as there is one. Returns null when nothing fits. */
export function findYard(w: World, x: number, y: number, reach = 500): YardSite | null {
  const l: [number, YardSite][] = []; for (const e of w.edges.values()) {
    if (e.cls < 4 || e.cls > 8 || e.flags & (EF.TUNNEL | EF.BRIDGE | EF.ROUNDABOUT | EF.UNPAVED | EF.COVERED | EF.CLOSED) || e.len < 20 || Math.hypot(e.x[0] - x, e.y[0] - y) > reach + e.len + 60) continue;
    for (let s = 6; s < e.len; s += 8) for (const side of [1, -1] as const) for (const gap of [5, 8, 12]) { const p = w.at(e, side, s, -(e.hw + gap + W2)), d = Math.hypot(p.x - x, p.y - y); if (d < reach) l.push([d + gap * 3, { x: p.x, y: p.y, h: p.h, z: 0, gap, road: e.id }]); }
  }
  for (const [, s] of l.sort((a, b) => a[0] - b[0])) if (plotFree(w, s)) return s; return null;
}
/** Level ground with no road, building, pavement, water, lamp or tree. Fills in the height. */
export function plotFree(w: World, s: YardSite): boolean {
  let lo = 1e9, hi = -1e9; for (let a = -L2 - 2; a <= L2 + 2; a += (YARD.length + 4) / 24) for (let b = -W2 - 2; b <= W2 + 2; b += (YARD.width + 4) / 15) {
    const [px, py] = toWorld(s, a, b), z = w.terrain(px, py); lo = Math.min(lo, z); hi = Math.max(hi, z); if (hi - lo > .4 || !w.tiles.has(`${Math.floor(px / 1000)}_${Math.floor(py / 1000)}`)) return false;
    for (const e of w.edgesNear(px, py)) if (w.project(e, px, py).d < e.hw + 1.5) return false; for (const { t, b } of w.buildingsNear(px, py)) if (inside(b.rings[0], px - t.ox, py - t.oy)) return false;
    const t = w.tiles.get(`${Math.floor(px / 1000)}_${Math.floor(py / 1000)}`)!; for (const q of [...t.sidewalks, ...t.medians, ...t.water.map(k => k.rings)]) if (inside(q[0], px - t.ox, py - t.oy)) return false;
  }
  const near = (px: number, py: number) => { const [a, b] = toLocal(s, px, py); return Math.abs(a) < L2 + .5 && Math.abs(b) < W2 + .5; };
  for (const t of w.tiles.values()) { if (Math.abs(t.ox + 500 - s.x) > 620 || Math.abs(t.oy + 500 - s.y) > 620) continue; for (const l of [t.lamps, t.street ? [] : t.palms, t.bus]) for (const q of l) if (near(q.x + t.ox, q.y + t.oy)) return false; for (const r of t.rails) for (let i = 0; i < r.line.length; i += 2) if (near(r.line[i] + t.ox, r.line[i + 1] + t.oy)) return false; }
  let ok = true; w.parked.each('items', s.x, s.y, 54, (t, d, o) => { if (SOLID[d[o + 5]] && near(t.ox + d[o], t.oy + d[o + 1])) ok = false; }); if (!ok) return false; s.z = hi + .07; return true;
}

// Layout -------------------------------------------------------------------------------------------------------------------
/** Local metres: x along the yard, y across it, h = 0 along x. The street and the gate are at y = -27.5. */
export interface Block { x: number; y: number; l: number; w: number; h?: number; kind: 'kerb' | 'wall' | 'fence' }
export interface Cone { x: number; y: number; /** knocked over, direction of the fall */ down: number | null }
export interface TaskArea { task: YardTask; /** where the middle of the car waits */ start: { x: number; y: number; h: number }; bay: (Bay & { lines: [number, number, number, number][] }) | null; spare: Bay[] }
export interface Layout { areas: Record<YardTask, TaskArea>; blocks: Block[]; cones: Cone[]; islands: { x0: number; x1: number; y0: number; y1: number }[]; car: { length: number; width: number } }
/** South lane with the three bays, hill lane, north lane, and the two lanes that join them. The loop runs counter-clockwise, one way. */
export const LANE = { south: [-16, -6], hill: [1.3, 6.7], north: [19, 25], side: [36.5, 43.5], gate: [-43, -33] } as const;
/** Up from x0, level, down to x3. The slope is 13 % in the middle of each side. */
export const HILL = { y: 4, w: 5, x0: 14, x1: 2, x2: -4, x3: -16, slope: .13, blend: 2, line: 6 } as const;
const PARK = { angle: -28, garage: -7, parallel: 19 } as const, EDGE = -16, TURN = 60 * Math.PI / 180;

/** Height above the level ground. */
export function hillAt(x: number, y: number): number {
  if (Math.abs(y - HILL.y) > HILL.w / 2 + .25 || x >= HILL.x0 || x <= HILL.x3) return 0; const n = HILL.x0 - HILL.x1, b = HILL.blend, m = HILL.slope, u = Math.min(n, x > HILL.x1 ? HILL.x0 - x : x < HILL.x2 ? x - HILL.x3 : n);
  return u < b ? m * u * u / (2 * b) : u > n - b ? m * (n - b) - m * (n - u) ** 2 / (2 * b) : m * (u - b / 2);
}
/** Bays grow with the car, so every car of the game has the same task. */
export function layoutYard(car: { length: number; width: number }): Layout {
  const { length: L, width: W } = car, gw = W + .95, gl = L + .8, pw = W + .85, pl = 1.5 * L + .9;
  const lines = (b: Bay, left: boolean, front: boolean): [number, number, number, number][] => { const c = Math.cos(b.h), s = Math.sin(b.h), p = (f: number, g: number) => [b.x + c * f - s * g, b.y + s * f + c * g], q = (a: number[], d: number[]) => [...a, ...d] as [number, number, number, number], l = b.l / 2, w = b.w / 2, o = [q(p(-l, -w), p(l, -w))]; if (left) o.push(q(p(-l, w), p(l, w))); o.push(front ? q(p(l, -w), p(l, w)) : q(p(-l, -w), p(-l, w))); if (front && !left) o.push(q(p(-l, -w), p(-l, w))); return o; };
  const dep = gl / 2 * Math.sin(TURN) + gw / 2 * Math.cos(TURN), ay = EDGE - dep, ax = -22 + (-9.4 - ay) / Math.tan(TURN), step = gw / Math.sin(TURN), A: Bay = { x: ax, y: ay, h: -TURN, w: gw, l: gl }, G: Bay = { x: 0, y: EDGE - gl / 2, h: Math.PI / 2, w: gw, l: gl }, P: Bay = { x: 28, y: EDGE - pw / 2, h: 0, w: pw, l: pl };
  const area = (task: YardTask, x: number, y: number, h: number, b: Bay | null = null, l: [number, number, number, number][] = [], spare: Bay[] = []): TaskArea => ({ task, start: { x, y, h }, bay: b && { ...b, lines: l }, spare });
  const cone = (x: number, y: number): Cone => ({ x, y, down: null }), at = (b: Bay, f: number, g: number) => cone(b.x + Math.cos(b.h) * f - Math.sin(b.h) * g, b.y + Math.sin(b.h) * f + Math.cos(b.h) * g), blocks: Block[] = [], islands = [{ x0: -34.5, x1: 34.5, y0: -6, y1: 1.3 }, { x0: -34.5, x1: 34.5, y0: 6.7, y1: 19 }];
  for (const i of islands) { const x = (i.x0 + i.x1) / 2, y = (i.y0 + i.y1) / 2, l = i.x1 - i.x0, w = i.y1 - i.y0, r = 1.2; blocks.push({ x, y, l, w: w - 2 * r, kind: 'kerb' }, { x, y, l: l - 2 * r, w, kind: 'kerb' }); }
  blocks.push({ x: 0, y: 26.25, l: YARD.length, w: 2.5, kind: 'kerb' }, { x: 44.4, y: 0, l: 1.2, w: YARD.width, kind: 'kerb' }, { x: -44.4, y: 0, l: 1.2, w: YARD.width, kind: 'kerb' }, { x: 5.75, y: -25.75, l: 77.5, w: 3.5, kind: 'kerb' }, { x: -28, y: -21.5, l: 9.4, w: 10, kind: 'kerb' }, { x: -38, y: -27.3, l: 11, w: .3, kind: 'fence' });
  blocks.push({ x: P.x, y: EDGE - pw - .3, l: pl, w: .3, kind: 'kerb' }, { x: 0, y: EDGE - gl - .55, l: gw, w: .3, kind: 'kerb' }); for (const k of [1, -1]) blocks.push({ x: (HILL.x0 + HILL.x3) / 2, y: HILL.y + k * (HILL.w / 2 + .1), l: HILL.x0 - HILL.x3, w: .2, kind: 'wall' });
  const cones = [at(G, gl / 2, gw / 2 + .22), at(G, gl / 2, -gw / 2 - .22), at(G, 0, gw / 2 + .22), at(G, 0, -gw / 2 - .22), at(G, -gl / 2, gw / 2 + .22), at(G, -gl / 2, -gw / 2 - .22), at(P, pl / 2 + .22, pw / 2 - .2), at(P, pl / 2 + .22, 0), at(P, -pl / 2 - .22, pw / 2 - .2), at(P, -pl / 2 - .22, 0), at(A, -gl / 2 - .1, -gw / 2 - .22), at(A, -gl / 2 - .1, gw / 2 + .22), ...[33, 24, 14, 4, -6, -16, -26].map(x => cone(x, 19.4)), ...[33, 24, 14, 4, -6, -16, -26].map(x => cone(x, 24.6))];
  return { car, islands, blocks, cones, areas: { angle: area('angle', PARK.angle, -9.4, 0, A, lines(A, true, true), [-1, 1].map(k => ({ ...A, x: ax + k * step }))), garage: area('garage', PARK.garage, -9.4, 0, G, lines(G, true, false)), parallel: area('parallel', PARK.parallel, -13.8, 0, P, lines(P, false, true)), hill: area('hill', 23, HILL.y, Math.PI), brake: area('brake', 28, 22, Math.PI) } };
}

// Text ---------------------------------------------------------------------------------------------------------------------
const t = (en: string, ar: string, hi: string): Text => ({ en, ar, hi });
export const TASK_TEXT: Record<YardTask, Text> = {
  parallel: t('Parallel parking', 'وقوف متوازٍ', 'समानांतर पार्किंग'), garage: t('Garage parking', 'وقوف في الكراج', 'गैराज पार्किंग'), angle: t('60 degree parking', 'وقوف بزاوية 60 درجة', '60 डिग्री पार्किंग'), hill: t('Hill stop and start', 'التوقف والانطلاق على المنحدر', 'चढ़ाई पर रुकना और चलना'), brake: t('Emergency brake', 'الفرملة الطارئة', 'आपातकालीन ब्रेक'),
};
export const YARD_TEXT = {
  name: t('Dunes Driving Institute', 'معهد الكثبان لتعليم القيادة', 'ड्यून्स ड्राइविंग इंस्टीट्यूट'),
  note: t('This yard is part of the game. It is not on the real map. The game is no official RTA product.', 'هذه الساحة جزء من اللعبة وليست على الخريطة الحقيقية. اللعبة ليست منتجاً رسمياً لهيئة الطرق والمواصلات.', 'यह यार्ड खेल का हिस्सा है। यह असली नक्शे पर नहीं है। यह खेल RTA का आधिकारिक उत्पाद नहीं है।'),
  go: t('Drive along the arrows to the blue box. Stop inside it.', 'اتبع الأسهم إلى المربع الأزرق وتوقف داخله.', 'तीरों के साथ नीले बॉक्स तक चलाएँ। उसके अंदर रुकें।'), ready: t('Fasten the belt. Check the mirror.', 'اربط الحزام وافحص المرآة.', 'सीट बेल्ट लगाएँ। शीशा देखें।'), fail: t('This try is over. You start again from the blue box.', 'انتهت هذه المحاولة. ستبدأ من جديد من المربع الأزرق.', 'यह प्रयास खत्म हुआ। आप नीले बॉक्स से फिर शुरू करेंगे।'), done: t('All manoeuvres are done.', 'اكتملت كل المناورات.', 'सभी अभ्यास पूरे हुए।'),
  do_parallel: t('Reverse into the bay on your right. Stop between the lines and hold the handbrake.', 'ارجع إلى الموقف على يمينك. توقف بين الخطوط وثبّت فرامل اليد.', 'दाईं ओर की जगह में पीछे लेकर पार्क करें। रेखाओं के बीच रुकें और हैंडब्रेक पकड़े रखें।'), do_garage: t('Drive past the bay, then reverse into it. Stop between the lines and hold the handbrake.', 'تجاوز الموقف ثم ارجع إليه. توقف بين الخطوط وثبّت فرامل اليد.', 'जगह से आगे जाएँ, फिर पीछे लेकर अंदर आएँ। रेखाओं के बीच रुकें और हैंडब्रेक पकड़े रखें।'), do_angle: t('Drive forward into the green bay. Stop between the lines and hold the handbrake.', 'تقدم إلى الموقف الأخضر. توقف بين الخطوط وثبّت فرامل اليد.', 'सीधे हरी जगह में जाएँ। रेखाओं के बीच रुकें और हैंडब्रेक पकड़े रखें।'),
  do_hill: t('Stop on the slope before the white line. Hold the handbrake, then move off without rolling back.', 'توقف على المنحدر قبل الخط الأبيض. ثبّت فرامل اليد ثم انطلق من دون رجوع.', 'ढलान पर सफेद रेखा से पहले रुकें। हैंडब्रेक पकड़ें, फिर पीछे लुढ़के बिना चलें।'), do_brake: t('Reach 30 km/h. Brake fully when the examiner calls "Stop".', 'اصل إلى 30 كم/س. اضغط الفرامل بالكامل عندما يقول الفاحص "قف".', '30 किमी/घंटा तक पहुँचें। परीक्षक के "रुको" कहने पर पूरा ब्रेक लगाएँ।'), stop: t('Stop!', 'قف الآن!', 'रुको!'),
  h_past: t('Signal right. Drive past the bay and stop.', 'أشر إلى اليمين. تجاوز الموقف وتوقف.', 'दायाँ इंडिकेटर दें। जगह से आगे जाकर रुकें।'), h_right: t('Reverse slowly. Turn the wheel fully right.', 'ارجع ببطء. أدر المقود إلى اليمين بالكامل.', 'धीरे पीछे लें। स्टीयरिंग पूरा दाएँ घुमाएँ।'), h_left: t('Turn the wheel fully left. Keep reversing slowly.', 'أدر المقود إلى اليسار بالكامل. تابع الرجوع ببطء.', 'स्टीयरिंग पूरा बाएँ घुमाएँ। धीरे पीछे लेते रहें।'), h_straight: t('Straighten the wheel. Look in both mirrors.', 'عدّل المقود. انظر في المرآتين.', 'स्टीयरिंग सीधा करें। दोनों शीशे देखें।'),
  off: t('Move off.', 'انطلق.', 'आगे बढ़ें।'),
  h_turn: t('Signal right. Turn when the bay opens on your right.', 'أشر إلى اليمين. انعطف عندما يظهر الموقف على يمينك.', 'दायाँ इंडिकेटर दें। दाईं ओर जगह खुलते ही मुड़ें।'), h_hold: t('You are in the bay. Stop and hold the handbrake.', 'أنت داخل الموقف. توقف وثبّت فرامل اليد.', 'आप जगह के अंदर हैं। रुकें और हैंडब्रेक पकड़े रखें।'), h_up: t('Drive up slowly. Stop close to the white line.', 'اصعد ببطء. توقف قرب الخط الأبيض.', 'धीरे ऊपर जाएँ। सफेद रेखा के पास रुकें।'), h_brake: t('Hold the handbrake for two seconds.', 'ثبّت فرامل اليد لثانيتين.', 'दो सेकंड तक हैंडब्रेक पकड़े रखें।'), h_off: t('Press the accelerator, then release the handbrake.', 'اضغط دواسة الوقود ثم حرر فرامل اليد.', 'एक्सीलेटर दबाएँ, फिर हैंडब्रेक छोड़ें।'), h_speed: t('Accelerate in a straight line to 30 km/h. Look ahead.', 'تسارع في خط مستقيم إلى 30 كم/س. انظر إلى الأمام.', 'सीधी रेखा में 30 किमी/घंटा तक गति बढ़ाएँ। आगे देखें।'),
} satisfies Record<string, Text>;
export type YardKey = keyof typeof YARD_TEXT;

export type Fault = 'belt' | 'mirror' | 'signal' | 'line' | 'cone' | 'kerb' | 'moves' | 'time' | 'roll' | 'rollFail' | 'stopLine' | 'early' | 'late' | 'distance' | 'slow' | 'fast' | 'left' | 'nose';
/** Demerit points are our own. Four points fail a manoeuvre, as in the RTA handbook. */
export const FAULTS: Record<Fault, { points: number; text: Text }> = {
  belt: { points: 2, text: t('You drove without the seat belt.', 'قدت من دون حزام الأمان.', 'आपने बिना सीट बेल्ट गाड़ी चलाई।') }, mirror: { points: 1, text: t('You moved off without a look in the mirror.', 'انطلقت من دون النظر في المرآة.', 'आप शीशा देखे बिना चल पड़े।') }, signal: { points: 1, text: t('You turned towards the bay without a signal.', 'اتجهت إلى الموقف من دون إشارة.', 'आप बिना इंडिकेटर दिए जगह की ओर मुड़े।') },
  line: { points: 2, text: t('A wheel touched a line of the bay.', 'لمست إحدى العجلات خط الموقف.', 'एक पहिया पार्किंग की रेखा से लगा।') }, cone: { points: 4, text: t('The car hit a cone.', 'صدمت السيارة قمعاً.', 'गाड़ी कोन से टकराई।') }, kerb: { points: 4, text: t('The car hit a kerb or a wall.', 'صدمت السيارة الرصيف أو الجدار.', 'गाड़ी किनारे या दीवार से टकराई।') }, moves: { points: 1, text: t('You used too many corrections.', 'أجريت تصحيحات كثيرة.', 'आपने बहुत बार गाड़ी आगे-पीछे की।') }, time: { points: 4, text: t('The time ran out.', 'انتهى الوقت.', 'समय खत्म हो गया।') },
  roll: { points: 2, text: t('The car rolled back more than 30 cm.', 'رجعت السيارة أكثر من 30 سم.', 'गाड़ी 30 सेमी से ज़्यादा पीछे लुढ़की।') }, rollFail: { points: 4, text: t('The car rolled back more than 50 cm.', 'رجعت السيارة أكثر من 50 سم.', 'गाड़ी 50 सेमी से ज़्यादा पीछे लुढ़की।') }, stopLine: { points: 4, text: t('You did not stop before the white line.', 'لم تتوقف قبل الخط الأبيض.', 'आप सफेद रेखा से पहले नहीं रुके।') },
  early: { points: 2, text: t('You braked before the call.', 'ضغطت الفرامل قبل النداء.', 'आपने आवाज़ से पहले ब्रेक लगाया।') }, late: { points: 2, text: t('You reacted after more than one second.', 'استجبت بعد أكثر من ثانية.', 'आपने एक सेकंड से ज़्यादा देर में प्रतिक्रिया दी।') }, distance: { points: 4, text: t('The stopping distance was too long.', 'كانت مسافة التوقف طويلة.', 'रुकने की दूरी बहुत लंबी थी।') }, slow: { points: 4, text: t('You did not reach 30 km/h in time.', 'لم تصل إلى 30 كم/س في الوقت المناسب.', 'आप समय पर 30 किमी/घंटा तक नहीं पहुँचे।') }, fast: { points: 2, text: t('You drove faster than 40 km/h in the yard.', 'تجاوزت 40 كم/س في الساحة.', 'आपने यार्ड में 40 किमी/घंटा से तेज़ गाड़ी चलाई।') },
  left: { points: 4, text: t('You left the area of the manoeuvre.', 'غادرت منطقة المناورة.', 'आप अभ्यास के क्षेत्र से बाहर चले गए।') }, nose: { points: 4, text: t('The car faces the wrong way in the bay.', 'السيارة في الاتجاه الخاطئ داخل الموقف.', 'जगह में गाड़ी गलत दिशा में खड़ी है।') },
};

// Run ----------------------------------------------------------------------------------------------------------------------
export interface TaskScore { task: YardTask; passed: boolean; score: number; attempts: number; time: number; faults: Fault[] }
export interface YardResult { passed: boolean; /** 0..100 */ score: number; test: boolean; tasks: TaskScore[]; /** the fault that ended a test */ critical: Fault | null; reasons: Text[] }
export type YardEvent = { t: 'say'; text: Text; /** shout it at once */ urgent?: boolean } | { t: 'fault'; task: YardTask; fault: Fault; points: number; text: Text } | { t: 'touch'; kind: 'cone' | 'kerb'; speed: number } | { t: 'task'; score: TaskScore } | { t: 'reset' } | { t: 'done'; result: YardResult };
export interface YardHud { task: YardTask; state: 'go' | 'run' | 'failed' | 'done'; n: number; of: number; test: boolean; title: Text; say: Text; /** practice only */ help: Text | null; note: Text; /** metres to the blue box, the bay or the line */ dist: number; /** degrees to turn, left is positive */ angle: number; /** metres beside the middle of the bay */ off: number; attempts: number; points: number; /** of this manoeuvre */ score: number; /** seconds */ left: number; /** km/h to reach, 0 = none */ speed: number }
export interface YardOptions { world: World; drive: Drive; tasks: YardTask[]; test: boolean; site?: YardSite; seed?: number }

const CONE_R = .19, near = (px: number, py: number, [ax, ay, bx, by]: [number, number, number, number]) => { const dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(ax + dx * u - px, ay + dy * u - py); };
/** One session in the yard. Owns the ground under the car until dispose. Call step after every drive.step. */
export class YardRun {
  readonly site: YardSite; readonly layout: Layout; readonly tasks: YardTask[]; readonly test: boolean; events: YardEvent[] = []; result: YardResult | null = null; state: YardHud['state'] = 'go'; /** goes up when cones or the target change */ rev = 0; /** the examiner has called */ called = false;
  private i = 0; private scores: TaskScore[] = []; private time = 0; private hold = 0; private moved = false; private signalled = false; private seen: Partial<Record<Fault, number>> = {}; private got: Fault[] = []; private tries = 1; private dir = 0; private moves = 0; private lastMove = 0; private touching = false; private clock = 0; private mirAt = -99; private indAt = -99; private hill = 0; private far = 0; private call = { at: 0, x: 0, done: false }; private rng: number; private wet = 0; private bumpT = -9; private boxes: { x: number; y: number; h: number; l: number; w: number }[];
  constructor(readonly o: YardOptions) {
    const s = o.site ?? findYard(o.world, YARD_AT.x, YARD_AT.y); if (!s) throw new Error('no plot for the yard'); this.site = s; this.test = o.test; this.tasks = ORDER.filter(k => o.tasks.includes(k)); if (!this.tasks.length) throw new Error('no yard task'); const c = o.drive.car.spec; this.layout = layoutYard(c); this.rng = (o.seed ?? 7) % 233280;
    o.world.overlay = (x, y) => { const [a, b] = toLocal(s, x, y); return Math.abs(a) > L2 || Math.abs(b) > W2 ? null : s.z + hillAt(a, b); };
    this.boxes = this.layout.blocks.map(b => { const [x, y] = toWorld(s, b.x, b.y); return { x, y, h: s.h + (b.h ?? 0), l: b.l, w: b.w }; }); o.drive.touch = v => this.solid(v); o.drive.solids = () => [...this.boxes.map(b => ({ x: b.x, y: b.y, h: b.h, len: b.l, wid: b.w })), ...this.layout.cones.filter(q => !q.down).map(q => { const [x, y] = toWorld(s, q.x, q.y); return { x, y, h: 0, len: CONE_R * 2, wid: CONE_R * 2 }; })]; for (let a = -L2 + 5; a < L2; a += 10) for (let b = -W2 + 4.6; b < W2; b += 9.16) { const [x, y] = toWorld(s, a, b); o.world.parked.keepClear(x, y, 7); }
    this.place(); this.begin();
  }
  get task() { return this.tasks[this.i]; }
  get area() { return this.layout.areas[this.task]; }
  dispose() { this.o.world.overlay = null; this.o.drive.touch = this.o.drive.solids = null; this.o.drive.noReverse = this.o.drive.still = false; this.o.world.parked.release(); }
  /** Back to the blue box with a fresh try. A test has one try. */
  retry() { if (this.test || this.result) return; this.tries++; this.place(); this.begin(); this.events.push({ t: 'reset' }); }

  /** Position of the car in the yard. */
  local(): [number, number, number] { const c = this.o.drive.car, [x, y] = toLocal(this.site, c.x, c.y); return [x, y, angle(c.heading - this.site.h)]; }
  private place() { const { x, y, h } = this.area.start, [a, b] = toWorld(this.site, x, y); this.o.drive.car.place(a, b, angle(this.site.h + h), this.site.z); this.o.drive.car.gear = 1; for (const c of this.layout.cones) c.down = null; this.rev++; }
  private begin() { this.state = 'run'; this.time = this.hold = this.moves = this.dir = this.hill = this.far = 0; this.moved = this.signalled = this.touching = this.called = false; this.seen = {}; this.got = []; this.rng = (this.rng * 9301 + 49297) % 233280; this.call = { at: 4 - this.rng / 233280 * 9, x: 0, done: false }; this.o.drive.noReverse = this.task === 'hill' || this.task === 'brake'; if (this.o.drive.noReverse && this.o.drive.car.gear < 0) this.o.drive.car.gear = 1; for (const c of this.layout.cones) c.down = null; this.rev++; this.events.push({ t: 'say', text: YARD_TEXT[`do_${this.task}`] }); }
  private say(k: YardKey, urgent?: boolean) { this.events.push({ t: 'say', text: YARD_TEXT[k], urgent }); }
  private get points() { return this.got.reduce((n, f) => n + FAULTS[f].points, 0); }
  private fault(f: Fault, again = 0) { if (this.state !== 'run') return; const l = this.seen[f]; if (l !== undefined && (!again || this.clock - l < again)) return; this.seen[f] = this.clock; this.got.push(f); this.events.push({ t: 'fault', task: this.task, fault: f, points: FAULTS[f].points, text: FAULTS[f].text }); if (this.points >= RULE.fail) this.end(false); }

  private end(passed: boolean) {
    const p = this.points, sc: TaskScore = { task: this.task, passed, score: passed ? 100 - p * 10 : Math.max(0, Math.min(50, 100 - p * 10)), attempts: this.tries, time: Math.round(this.time * 10) / 10, faults: [...this.got] }; this.events.push({ t: 'task', score: sc }); this.o.drive.noReverse = false; this.hold = 0;
    if (!passed && !this.test) { this.state = 'failed'; this.say('fail'); return; } this.scores.push(sc);
    if (!passed || this.i === this.tasks.length - 1) { this.finish(); return; } this.i++; this.tries = 1; this.state = 'go'; this.rev++; this.say('go');
  }
  private finish() { const ok = this.scores.length === this.tasks.length && this.scores.every(s => s.passed), all = [...new Set(this.scores.flatMap(s => s.faults))], bad = this.scores.find(s => !s.passed); this.state = 'done'; this.result = { passed: ok, score: Math.round(this.scores.reduce((n, s) => n + s.score, 0) / this.tasks.length), test: this.test, tasks: this.scores, critical: bad?.faults[bad.faults.length - 1] ?? null, reasons: all.map(f => FAULTS[f].text) }; this.rev++; if (ok) this.say('done'); this.events.push({ t: 'done', result: this.result }); }

  /** Kerbs, walls and cones, called by the physics. A touch is a fault. It leaves no damage and is no crash for the driving record. */
  private solid(c: Vehicle) {
    const { length: L, width: W } = c.spec, n = c.contacts.length, dmg = c.damage, bump = (nx: number, ny: number, d: number, px: number, py: number, kind: 'cone' | 'kerb', give: number) => { const v = c.hit(nx, ny, d, px, py, 'object', 0, give); if (v > .03 && (kind === 'cone' || this.clock - this.bumpT > 1)) this.events.push({ t: 'touch', kind, speed: v }); if (kind === 'kerb') { if (v > .03) { this.bumpT = this.clock; this.fault('kerb'); } } else this.fault('cone'); };
    for (const b of this.boxes) { const q = Math.abs(b.x - c.x) + Math.abs(b.y - c.y) < b.l / 2 + b.w / 2 + L * 1.6 + 60 && boxHit(c.x, c.y, c.heading, L, W, b.x, b.y, b.h, b.l, b.w); if (q) bump(q.nx, q.ny, q.d + .002, c.x - q.nx * W / 2, c.y - q.ny * W / 2, 'kerb', 0); }
    const ch = Math.cos(c.heading), sh = Math.sin(c.heading); for (const k of this.layout.cones) { if (k.down !== null) continue; const [x, y] = toWorld(this.site, k.x, k.y), dx = x - c.x, dy = y - c.y, f = dx * ch + dy * sh, g = -dx * sh + dy * ch, hf = L / 2 + CONE_R, hw = W / 2 + CONE_R; if (Math.abs(f) > hf || Math.abs(g) > hw) continue; const side = hw - Math.abs(g) < hf - Math.abs(f), nx = side ? sh * Math.sign(g) : -ch * Math.sign(f), ny = side ? -ch * Math.sign(g) : -sh * Math.sign(f); k.down = angle(Math.atan2(-ny, -nx) - this.site.h); this.rev++; bump(nx, ny, .02, x, y, 'cone', 0); }
    c.contacts.length = Math.min(n, c.contacts.length); c.damage = dmg;
  }
  private inBox() { const [x, y, h] = this.local(), s = this.area.start, c = Math.cos(s.h), n = Math.sin(s.h), dx = x - s.x, dy = y - s.y; return Math.abs(dx * c + dy * n) < 1.6 && Math.abs(-dx * n + dy * c) < .9 && Math.abs(angle(h - s.h)) < .22; }

  step(dt: number, env: { wet: number } = { wet: 0 }) {
    if (this.result) return; const d = this.o.drive, c = d.car, v = Math.abs(c.vx); this.clock += dt; this.wet = env.wet; if (d.mirror) this.mirAt = this.clock; if (d.ind === 'right') this.indAt = this.clock;
    d.still = (this.state === 'go' && v < .4 || this.state === 'run' && !this.moved) && this.inBox(); if (this.state === 'failed') { if ((this.hold += dt) > 3) this.retry(); return; } if (this.state === 'go') { this.hold = this.inBox() && v < .15 ? this.hold + dt : 0; if (this.hold > .5) this.begin(); return; }
    const [x, y, h] = this.local(), a = this.area; if (v > .25 && !this.moved) { this.moved = true; if (this.clock - this.mirAt > 12) this.fault('mirror'); } if (this.moved) this.time += dt; if (v > .5 && !d.belt) this.fault('belt'); if (this.time > LIMIT[a.task]) this.fault('time'); if (this.state !== 'run') return;
    const s = v > .15 ? Math.sign(c.vx) : 0; if (s && s !== this.dir) { if (this.dir) { this.moves++; if (this.moves > MOVES[a.task]) this.fault('moves', .5); } this.dir = s; }
    if (a.bay) this.bay(dt, x, y, h, v); else if (a.task === 'hill') this.slope(dt, x, y, v); else this.stop(dt, x, v);
  }
  private bay(dt: number, x: number, y: number, h: number, v: number) {
    const a = this.area, b = a.bay!, c = this.o.drive.car, sp = c.spec; if (Math.hypot(x - b.x, y - b.y) > 26) return this.fault('left');
    if (!this.signalled && (c.vx < -.2 || Math.abs(h) > .16)) { this.signalled = true; if (this.clock - this.indAt > 6) this.fault('signal'); }
    let on = false; const ch = Math.cos(h), sh = Math.sin(h), rear = sp.wheelbase * sp.front; for (const f of [sp.wheelbase - rear, -rear]) for (const g of [-1, 1]) { const px = x + ch * f - sh * g * sp.track / 2, py = y + sh * f + ch * g * sp.track / 2; for (const l of b.lines) if (near(px, py, l) < .16) on = true; } if (on && !this.touching) this.fault('line', .6); this.touching = on; if (this.state !== 'run') return;
    const q = bayState(b, x, y, h, sp.length, sp.width); this.hold = q.inside && v < .1 && this.o.drive.last.handbrake ? this.hold + dt : 0; if (this.hold > RULE.hold) { if (Math.cos(h - b.h) < 0) this.fault('nose'); if (this.state === 'run') this.end(true); }
  }
  private slope(dt: number, x: number, y: number, v: number) {
    const c = this.o.drive.car, front = x - c.spec.length / 2 - HILL.line, hb = this.o.drive.last.handbrake; if (Math.abs(y - HILL.y) > 4 || x > 30) return this.fault('left');
    if (this.hill === 0) { if (front < -.25) return this.fault('stopLine'); if (v < .1 && front < RULE.stopLine) { this.hill = 1; this.far = x; this.rev++; } return; }
    this.far = Math.min(this.far, x); const back = x - this.far; if (back > RULE.rollFail) return this.fault('rollFail'); if (back > RULE.roll) this.fault('roll'); if (this.state !== 'run') return;
    if (this.hill === 1) { if (front < -.25) return this.fault('stopLine'); this.hold = v < .1 && hb ? this.hold + dt : 0; if (this.hold > RULE.hillHold) { this.hill = 2; this.say(this.test ? 'off' : 'h_off'); } } else if (x < HILL.x2 - 2) this.end(true);
  }
  private stop(dt: number, x: number, v: number) {
    const c = this.o.drive.car, k = v * 3.6, br = this.o.drive.last.brake > .15 || this.o.drive.last.handbrake; if (k > RULE.brakeOver) this.fault('fast'); if (this.state !== 'run') return;
    if (!this.called) { if (br && k > 15) this.fault('early'); if (this.state !== 'run') return; if (x < this.call.at && k > RULE.brakeKmh - 2) { this.called = true; this.call.x = x; this.hold = 0; this.say('stop', true); } else if (x < -12) this.fault('slow'); return; }
    this.hold += dt; if (!this.call.done) { if (br) this.call.done = true; else if (this.hold > RULE.reaction) { this.call.done = true; this.fault('late'); } } if (this.state !== 'run') return; if (this.call.x - x > RULE.stopM + RULE.wetM * this.wet) return this.fault('distance'); if (Math.abs(c.vx) < .08) this.end(true);
  }

  private help(): YardKey | null {
    if (this.test || this.state !== 'run') return null; const [x, y, h] = this.local(), a = this.area, sp = this.o.drive.car.spec, rx = x - Math.cos(h) * sp.wheelbase * sp.front, b = a.bay; if (!this.moved && (!this.o.drive.belt || this.clock - this.mirAt > 12)) return 'ready';
    if (a.task === 'brake') return this.called ? 'stop' : 'h_speed'; if (a.task === 'hill') return this.hill === 0 ? 'h_up' : this.hill === 1 ? 'h_brake' : 'h_off'; if (bayState(b!, x, y, h, sp.length, sp.width).inside) return 'h_hold'; const e = Math.abs(angle(h - b!.h));
    if (a.task === 'angle') return e < .2 ? 'h_straight' : 'h_turn'; if (a.task === 'garage') return e < .2 ? 'h_straight' : this.dir < 0 || h > .2 ? 'h_right' : rx > b!.x + turnR(sp) - .7 ? 'h_right' : 'h_past';
    const s = parallelS(sp, b!); return this.dir >= 0 && rx < s.x + s.dx - .8 && h < .15 ? 'h_past' : y - Math.sin(h) * sp.wheelbase * sp.front < b!.y + s.d / 2 ? 'h_left' : 'h_right';
  }
  hud(): YardHud {
    const [x, y, h] = this.local(), a = this.area, go = this.state === 'go', b = a.bay, p = go ? a.start : b ?? a.start, sp = this.o.drive.car.spec, q = b && bayState(b, x, y, h, sp.length, sp.width), k = this.help(), run = this.state === 'run';
    return { task: this.task, state: this.state, n: this.i + 1, of: this.tasks.length, test: this.test, title: TASK_TEXT[this.task], say: YARD_TEXT[go ? 'go' : this.state === 'failed' ? 'fail' : this.state === 'done' ? 'done' : this.called ? 'stop' : `do_${this.task}` as const], help: k && YARD_TEXT[k], note: YARD_TEXT.note, dist: !go && a.task === 'hill' ? Math.max(0, x - sp.length / 2 - HILL.line) : Math.hypot(p.x - x, p.y - y), angle: (go ? angle(a.start.h - h) : b ? a.task === 'garage' ? angle(b.h - h) : -q!.angle : angle(a.start.h - h)) * 57.2958, off: q && !go ? q.off : 0, attempts: this.tries, points: this.points, score: Math.max(0, 100 - this.points * 10), left: run ? Math.max(0, LIMIT[a.task] - this.time) : 0, speed: run && a.task === 'brake' && !this.called ? RULE.brakeKmh : 0 };
  }
  /** The way through this manoeuvre for the rear axle, in yard metres. The renderer paints it in practice. */
  guide(): Leg[] { return legs(this.area, this.o.drive.car.spec); }
}

// Paths and a driver -------------------------------------------------------------------------------------------------------
export interface Leg { dir: 1 | -1; p: [number, number][] }
const turnR = (s: VehicleSpec) => s.wheelbase / Math.tan(s.maxSteer) * 1.13;
const parallelS = (s: VehicleSpec, b: Bay) => { const R = turnR(s), d = -13.8 - b.y, th = Math.acos(1 - d / (2 * R)); return { R, d, th, dx: 2 * R * Math.sin(th), /** rear axle at the end */ x: b.x - b.l / 2 + .5 + s.length / 2 - s.wheelbase * s.front }; };
const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => { const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) * r / .25)), o: [number, number][] = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; };
export function legs(a: TaskArea, s: VehicleSpec): Leg[] {
  const rb = s.wheelbase * s.front, R = turnR(s), { x, y } = a.start, b = a.bay, H = Math.PI / 2;
  if (a.task === 'hill') return [{ dir: 1, p: [[x + rb, y], [HILL.line + s.length / 2 + .6 + rb, y]] }, { dir: 1, p: [[HILL.line + s.length / 2 + .6 + rb, y], [HILL.x3 - 4, y]] }]; if (a.task === 'brake') return [{ dir: 1, p: [[x + rb, y], [-30, y]] }];
  if (a.task === 'garage') return [{ dir: 1, p: [[x - rb, y], [b!.x + R + .35, y]] }, { dir: -1, p: [[b!.x + R + .35, y], ...arc(b!.x + R, y - R, R, H, 2 * H), [b!.x, b!.y - rb]] }];
  if (a.task === 'parallel') { const q = parallelS(s, b!), X = q.x + q.dx; return [{ dir: 1, p: [[x - rb, y], [X + .35, y]] }, { dir: -1, p: [[X + .35, y], ...arc(X, y - q.R, q.R, H, H + q.th), ...arc(q.x, b!.y + q.R, q.R, -H + q.th, -H)] }]; }
  const px = b!.x + (b!.y - y) / Math.tan(TURN), T = R * Math.tan(TURN / 2); return [{ dir: 1, p: [[x - rb, y], ...arc(px - T, y - R, R, H, H - TURN), [b!.x - Math.cos(TURN) * rb, b!.y + Math.sin(TURN) * rb]] }];
}

/** Drives the yard by itself with the same pedals and wheel as a player: for tests and demos. */
export class YardPilot {
  /** what to leave out, for tests */ skip = new Set<'belt' | 'mirror' | 'signal' | 'brake'>(); private plan: Leg[] = []; private k = 0; private at = 0; private key = ''; private rest = 0; private last: YardTask | null = null;
  constructor(private r: YardRun) {}
  private road(): Leg[] {
    const r = this.r, sp = r.o.drive.car.spec, rb = sp.wheelbase * sp.front, [x, y, h] = r.local(), s = r.area.start, out: Leg[] = []; let px = x - Math.cos(h) * rb, py = y - Math.sin(h) * rb;
    if (this.last && r.layout.areas[this.last].bay) { const e = legs(r.layout.areas[this.last], sp).at(-1)!, p = [...e.p].reverse(); out.push({ dir: -e.dir as 1 | -1, p }); [px, py] = p[p.length - 1]; }
    const T = r.task, south = !!r.area.bay, end: [number, number] = [s.x - Math.cos(s.h) * rb, s.y], p: [number, number][] = [[px, py]], S = 40, seg = Math.abs(px) > 35 ? px > 0 ? 'E' : 'W' : py < -5 ? 'S' : py > 18 ? 'N' : 'H';
    if (!(seg === 'S' && south && px < s.x - 2)) { const up = T === 'hill' ? HILL.y : 22; let q: string = seg; if (q === 'S') { p.push([S, py]); q = 'E'; } if (q === 'E') { p.push([S, up]); q = T === 'hill' ? 'H' : 'N'; } if (south || seg === 'H' || seg === 'N' || seg === 'W') { if (seg === 'S' || seg === 'E') p.push([-S, up]); else if (seg !== 'W') p.push([-S, py]); if (south) p.push([-S, s.y]); else p.push([-S, -11], [S, -11], [S, up]); } }
    else for (let i = 1; i < 16; i++) p.push([px + (end[0] - 2.5 - px) * i / 16, py + (s.y - py) * (1 - Math.cos(i / 16 * Math.PI)) / 2]);
    p.push([end[0] - Math.cos(s.h) * 2.5, s.y], end); out.push({ dir: 1, p: round(p, 7.6) }); return out;
  }
  controls(dt: number): Controls {
    const r = this.r, d = r.o.drive, c = d.car, sp = c.spec, off: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: true }, id = `${r.state}${r.task}${r.hud().attempts}`; d.mirror = 0; if (r.state === 'done' || r.state === 'failed') return { ...off, brake: .4 };
    if (id !== this.key) { this.key = id; this.k = this.at = this.rest = this.push = 0; this.plan = r.state === 'go' ? this.road() : legs(r.area, sp); if (r.state === 'run') this.last = r.task; }
    if (!this.skip.has('belt')) d.belt = true; const run = r.state === 'run', bay = run && !!r.area.bay; this.rest += dt; if (run && !this.skip.has('mirror') && this.rest < .4) d.mirror = 1; if (bay && !this.skip.has('signal') && d.ind !== 'right' && this.rest < .5) d.indicate('right'); if (run && this.k === 0 && this.at === 0 && this.rest < .6) return off;
    const L = this.plan[this.k]; if (!L) return off; const [x, y, h] = r.local(), rb = sp.wheelbase * sp.front, X = x - Math.cos(h) * rb, Y = y - Math.sin(h) * rb, P = L.p;
    // Closest point ahead of the last one, then a target a little further on.
    let bi = this.at, bd = 1e9, bu = 0; for (let i = this.at; i < Math.min(P.length - 1, this.at + 14); i++) { const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, u = Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy || 1e-9))), q = Math.hypot(ax + dx * u - X, ay + dy * u - Y); if (q < bd - 1e-6) { bd = q; bi = i; bu = u; } } this.at = bi;
    let rem = 0; for (let i = bi; i < P.length - 1; i++) rem += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) * (i === bi ? 1 - bu : 1); const v = Math.abs(c.vx), brake = r.task === 'brake' && run, look = Math.min(6, .95 + v * .55); let g = look, tx = 0, ty = 0; for (let i = bi, u = bu; ; i++, u = 0) { const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, l = Math.hypot(dx, dy) || 1e-9, m = l * (1 - u); if (m >= g || i === P.length - 2) { tx = ax + dx * (u + g / l); ty = ay + dy * (u + g / l); break; } g -= m; }
    const lat = -(tx - X) * Math.sin(h) + (ty - Y) * Math.cos(h), k2 = 2 * lat / ((tx - X) ** 2 + (ty - Y) ** 2), lock = sp.maxSteer / (1 + (c.speed / 15) ** 1.7) + .012, steer = Math.max(-1, Math.min(1, -Math.atan(k2 * sp.wheelbase) / lock));
    if (brake) return r.called ? { steer: 0, throttle: 0, brake: this.skip.has('brake') ? 0 : 1, handbrake: false } : { steer, throttle: v * 3.6 < RULE.brakeKmh + 1 ? 1 : .1, brake: 0, handbrake: false };
    /* the handbrake stops the car within centimetres, so in reverse it comes at the end and not before */ if (rem < .06 + (L.dir < 0 ? v * dt : 0) || rem < (L.dir < 0 ? .1 : .3) && v < .02) { if (v > .03) return { steer, throttle: 0, brake: L.dir < 0 ? 0 : .6, handbrake: true }; const hill = run && r.task === 'hill' && this.k === 0; if (hill && r.hud().help !== YARD_TEXT.h_off && (this.wait += dt) < 2.6) return off; if (this.k < this.plan.length - 1) { this.k++; this.at = 0; this.wait = this.push = 0; } return off; }
    const cap = run ? r.task === 'hill' ? 2.4 : L.dir < 0 ? .9 : 1.6 : L.dir < 0 ? 1 : 4, bend = Math.abs(steer) > .3 ? 1.9 : 9, want = Math.min(cap, bend, Math.sqrt(2 * .9 * rem) * .8 + .12), err = want - v, gas = Math.max(0, Math.min(.9, err * .4 + (this.push = err < -.1 ? 0 : Math.max(0, Math.min(.8, this.push + err * dt * .9))))), br = err < -.15 ? Math.min(.6, -err * .5) : 0;
    if (L.dir > 0) return c.gear < 0 ? { steer, throttle: .5, brake: 0, handbrake: false } : { steer, throttle: br ? 0 : gas, brake: br, handbrake: false }; return c.gear >= 0 ? { steer, throttle: 0, brake: 1, handbrake: false } : { steer, throttle: 0, brake: br ? 0 : gas, handbrake: v > 1.3 };
  }
  private wait = 0; private push = 0;
}
/** Rounds the corners of a line. The last two legs run straight on, so the bend before them takes a whole leg. */
function round(p: [number, number][], r: number): [number, number][] {
  const o: [number, number][] = [p[0]]; for (let i = 1; i < p.length - 1; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], [cx, cy] = p[i + 1], l1 = Math.hypot(ax - bx, ay - by), l2 = Math.hypot(cx - bx, cy - by), ux = (ax - bx) / l1, uy = (ay - by) / l1, wx = (cx - bx) / l2, wy = (cy - by) / l2, q = Math.min(r, l1 * .49, l2 * (i === p.length - 3 ? .98 : .49)); if (Math.abs(ux * wy - uy * wx) < .3 || !l1 || !l2) { o.push(p[i]); continue; } for (let k = 0; k <= 10; k++) { const u = k / 10, a = (1 - u) ** 2 * q, b = u ** 2 * q; o.push([bx + ux * a + wx * b, by + uy * a + wy * b]); } } o.push(p[p.length - 1]); return o;
}
