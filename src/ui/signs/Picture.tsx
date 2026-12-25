import type { ComponentChildren } from 'preact';
import type { Arm, JunctionPic, LineType, Pic, RoadPic, Vehicle } from '../../game/theory/pictures';
import { Sign } from './Sign';

/** Junctions and roads from above, drawn from data. The arm at the bottom is the road you come from. Right-hand traffic, never mirrored. */
const ROAD = '#4a5459', LAND = '#d9cdb2', PAVE = '#c6beab', PAINT = '#fbfcf8', AMBER = '#f5a623', YELLOW = '#f2c21b';
const TURN: Record<Arm, number> = { S: 0, W: 90, N: 180, E: 270 }, ARMS: Arm[] = ['S', 'W', 'N', 'E'];
const COLOUR = { you: AMBER, a: '#2f6fb0', b: '#8a4a9e', c: '#3f8a63' } as const, NAME = { you: '', a: 'A', b: 'B', c: 'C' } as const;
type Id = keyof typeof COLOUR;

/** A vehicle that points up, its middle at 0, 0. The letter stays upright. */
function Body({ x, y, a, id, type = 'car', lights, go }: { x: number; y: number; a: number; id: Id; type?: Vehicle; lights?: 'brake' | 'hazard'; go?: 'left' | 'right' }) {
  const long = type === 'bus' ? 58 : type === 'ambulance' ? 44 : type === 'bike' ? 26 : 38, w = type === 'bike' ? 10 : type === 'bus' ? 24 : 21, em = type === 'ambulance' || type === 'police', fill = em ? PAINT : COLOUR[id], blink = lights === 'hazard' ? [-1, 1] : go ? [go === 'left' ? -1 : 1] : [];
  return <g transform={`translate(${x} ${y})`}><g transform={`rotate(${a})`}>
    <rect x={-w / 2} y={-long / 2} width={w} height={long} rx="5" fill={fill} stroke="#15262b" stroke-width="1.5" /><path d={`M${-w / 2 + 3} ${-long / 2 + 12}q${w / 2 - 3}-6 ${w - 6} 0l-1.5 5h${-(w - 9)}zM${-w / 2 + 4} ${long / 2 - 5}h${w - 8}l-1.5-4h${-(w - 11)}z`} fill="#1d3238" />
    {em && <><path d={`M${-w / 2} 1h${w}v5h${-w}z`} fill={type === 'police' ? '#0a7a4a' : '#c93a2c'} /><rect x="-8" y="-5" width="7" height="5" fill="#c93a2c" /><rect x="1" y="-5" width="7" height="5" fill="#2563c9" /></>}
    {lights === 'brake' && <path d={`M${-w / 2 + 1} ${long / 2 - 3}h5v4h-5zM${w / 2 - 6} ${long / 2 - 3}h5v4h-5z`} fill="#ff3b2f" />}
    {blink.map(s => <g key={s} fill="#ffb300" stroke="#15262b" stroke-width=".6"><circle cx={s * w / 2} cy={-long / 2 + 4} r="3.4" /><circle cx={s * w / 2} cy={long / 2 - 4} r="3.4" /></g>)}
  </g>{id !== 'you' && <><circle r="9" fill={PAINT} stroke="#15262b" stroke-width="1.2" cy={em ? 13 : 2} /><text y={em ? 17.5 : 6.5} text-anchor="middle" font-size="13" font-weight="700" font-family="Arial, sans-serif" fill="#15262b">{NAME[id]}</text></>}</g>;
}
/** The way a car goes: a line with an arrow head. */
const Way = ({ d, x, y, a, c }: { d: string; x: number; y: number; a: number; c: string }) => <g fill="none" stroke-linecap="round"><path d={d} stroke="#15262b" stroke-width="7.5" opacity=".55" /><path d={d} stroke={c} stroke-width="4.5" /><path d="M0-10L8 5H-8z" transform={`translate(${x} ${y}) rotate(${a})`} fill={c} stroke="#15262b" stroke-width="1.2" /></g>;
const Zebra = ({ x0, x1, y, h = 16 }: { x0: number; x1: number; y: number; h?: number }) => <>{Array.from({ length: Math.floor((x1 - x0) / 9) }, (_, i) => <rect key={i} x={x0 + 2 + i * 9} y={y} width="5" height={h} fill={PAINT} />)}</>;
const rot = (x: number, y: number, a: number) => { const q = a * Math.PI / 180, c = Math.cos(q), s = Math.sin(q); return [150 + (x - 150) * c - (y - 150) * s, 150 + (x - 150) * s + (y - 150) * c] as const; };

function Junction({ p }: { p: JunctionPic }) {
  const L = 28, n = p.lanes ?? 1, W = L * n, round = p.shape === 'circle', arms = p.shape === 'tee' ? ARMS.filter(a => a !== 'N') : ARMS, R = round ? 78 : W, edge = 150 + (round ? 80 : W), lane = (i = 0) => 150 + L / 2 + L * i;
  const heads: ComponentChildren[] = [], ways: ComponentChildren[] = [], cars: ComponentChildren[] = [];
  for (const m of p.cars) {
    const a = TURN[m.from], turn = (TURN[m.to] - a + 360) % 360, c = COLOUR[m.id], x = lane(m.lane), y0 = edge + (p.zebra?.includes(m.from) ? 52 : 34), r = 58, on = (deg: number) => [150 + r * Math.cos(deg * Math.PI / 180), 150 - r * Math.sin(deg * Math.PI / 180)] as const;
    // Angles in the circle count counter-clockwise from the right, the way traffic turns. You come in at the bottom, 270 degrees.
    if (round) {
      const exit = [270, 180, 90, 0].indexOf(turn), start = m.inside ? 246 : 305, end = 325 + exit * 90, [sx, sy] = on(start), [ex, ey] = on(end), sweep = end - start > 180 ? 1 : 0, k = (sx - x) / .819, [qx, qy] = rot(211, 164, -90 * exit), [ox, oy] = rot(262, 164, -90 * exit), oa = 90 - 90 * exit;
      const d = `${m.inside ? `M${sx} ${sy}` : `M${x} ${y0 - 20}L${x} ${sy + .574 * k + 7}Q${x} ${sy + .574 * k} ${sx} ${sy}`}A${r} ${r} 0 ${sweep} 0 ${ex} ${ey}Q${qx} ${qy} ${ox} ${oy}`;
      ways.push(<g key={m.id} transform={`rotate(${a} 150 150)`}><Way d={d} x={ox} y={oy} a={oa} c={c} /></g>); const [cx, cy] = m.inside ? rot(sx, sy, a) : rot(x, y0, a); cars.push(<Body key={m.id} x={cx} y={cy} a={a + (m.inside ? 66 : 0)} id={m.id} type={m.type} />); continue;
    }
    if (m.inside) { const [cx, cy] = rot(x, 68, a); cars.push(<Body key={m.id} x={cx} y={cy} a={a} id={m.id} type={m.type} lights="brake" />, <Body key={`${m.id}2`} x={cx} y={cy - 44} a={a} id="b" lights="brake" />); continue; }
    const [d, ox, oy, oa] = turn === 270 ? [`M${x} ${y0 - 20}V${edge + 2}Q${x} ${lane()} ${edge + 14} ${lane()}`, edge + 22, lane(), 90] as const : turn === 90 ? [`M${x} ${y0 - 20}V${170}Q${x} ${300 - lane()} ${300 - edge - 8} ${300 - lane()}`, 300 - edge - 16, 300 - lane(), -90] as const : [`M${x} ${y0 - 20}V${300 - edge - (p.box ? -24 : 8)}`, x, 300 - edge - (p.box ? -18 : 14), 0] as const;
    ways.push(<g key={m.id} transform={`rotate(${a} 150 150)`}><Way d={d} x={ox} y={oy} a={oa} c={c} /></g>); const [cx, cy] = rot(x, y0, a); cars.push(<Body key={m.id} x={cx} y={cy} a={a} id={m.id} type={m.type} />);
  }
  for (const a of arms) {
    const s = p.signs?.[a], z = p.zebra?.includes(a), g = (kids: ComponentChildren) => <g key={a} transform={`rotate(${TURN[a]} 150 150)`}>{kids}</g>, stop = edge + (z ? 24 : 4), light = s && s !== 'stop' && s !== 'giveway';
    heads.push(g(<>
      <path d={`M150 ${stop + 4}V300`} stroke={PAINT} stroke-width="2.5" stroke-dasharray={s ? undefined : '10 8'} />{n > 1 && Array.from({ length: n - 1 }, (_, i) => <path key={i} d={`M${150 + L * (i + 1)} ${stop + 4}V300M${150 - L * (i + 1)} ${edge}V300`} stroke={PAINT} stroke-width="2" stroke-dasharray="10 8" />)}
      {s === 'giveway' ? <path d={`M152 ${stop}h${W - 4}`} stroke={PAINT} stroke-width="4" stroke-dasharray="7 4" /> : s ? <path d={`M152 ${stop}h${W - 4}`} stroke={PAINT} stroke-width="5" /> : null}
      {z && <Zebra x0={150 - W} x1={150 + W} y={edge + 4} />}
    </>));
    if (s) { const [x, y] = rot(150 + W + 17, stop + 12, TURN[a]); heads.push(<g key={`${a}s`} transform={`translate(${x} ${y})`}>{light ? <><rect x="-9" y="-21" width="18" height="42" rx="4" fill="#10181b" stroke={PAINT} stroke-width="1.5" />{(['red', 'amber', 'green'] as const).map((k, i) => <circle key={k} cy={-13 + i * 13} r="5" fill={s === k ? { red: '#ff3b2f', amber: '#ffb300', green: '#2fd36b' }[k] : '#3d474b'} />)}</> : <svg x="-15" y="-15" width="30" height="30" viewBox="0 0 120 120" overflow="visible"><Sign id={s} size="120" /></svg>}</g>); }
  }
  const people = (p.people ?? []).flatMap(a => [-.35, .55].map(i => { const [x, y] = rot(150 + W * i, edge + 12, TURN[a]); return <g key={a + i} transform={`translate(${x} ${y}) rotate(${TURN[a]})`}><ellipse rx="4.5" ry="8" fill="#c93a2c" stroke={PAINT} stroke-width="1.5" /><circle r="3.6" fill="#2b1d14" /></g>; }));
  return <svg class="scene-top" viewBox="0 0 300 300" aria-hidden="true" focusable="false">
    <rect width="300" height="300" fill={LAND} />
    {arms.map(a => <rect key={a} x={150 - W - 7} y="150" width={W * 2 + 14} height="160" fill={PAVE} transform={`rotate(${TURN[a]} 150 150)`} />)}{round && <circle cx="150" cy="150" r="88" fill={PAVE} />}{p.shape === 'tee' && <rect x="0" y={150 - W - 7} width="300" height="7" fill={PAVE} />}
    {arms.map(a => <rect key={a} x={150 - W} y={150 - W} width={W * 2} height="170" fill={ROAD} transform={`rotate(${TURN[a]} 150 150)`} />)}{round && <><circle cx="150" cy="150" r={R + 2} fill={ROAD} /><circle cx="150" cy="150" r="36" fill={PAVE} /><circle cx="150" cy="150" r="31" fill="#8fae7a" /></>}
    {p.box && <g stroke={YELLOW} stroke-width="2.5" fill="none"><rect x={152 - W} y={152 - W} width={W * 2 - 4} height={W * 2 - 4} /><path d={Array.from({ length: 5 }, (_, i) => { const u = (W * 2 - 4) / 5, o = 152 - W, k = u * (i + 1), e = o + W * 2 - 4; return `M${o + k} ${o}L${o} ${o + k}M${e - k} ${e}L${e} ${e - k}M${e - k} ${o}L${e} ${o + k}M${o + k} ${e}L${o} ${e - k}`; }).join('')} /></g>}
    {heads}{ways}{cars}{people}
    {p.officer && <g transform="translate(150 150)"><circle r="15" fill={PAINT} stroke="#0b2a33" stroke-width="2" /><circle cy="-1" r="7" fill="#c49a6c" /><path d="M-8-2q8-13 16 0z" fill="#0a5a3a" /><path d="M8 4l15 9M-8 4l-15 9" stroke="#0a5a3a" stroke-width="6" stroke-linecap="round" /></g>}
  </svg>;
}

const PAINTED: Record<'left' | 'ahead' | 'right' | 'aheadright', string> = { ahead: 'M0 22V-6M0-20L9-3H-9z', right: 'M-5 22V2q0-6 6-6h3M20-4L4-13V5z', left: 'M5 22V2q0-6-6-6h-3M-20-4L-4-13V5z', aheadright: 'M-3 22V-6M-3-20L5-5H-11zM-3 8q0-6 8-6M18 2L6-5V9z' };
function RoadView({ p }: { p: RoadPic }) {
  const L = Math.min(52, 200 / p.lanes), W = L * p.lanes, x0 = 150 - W / 2 - (p.shoulder ? 12 : 0), x1 = x0 + W, sh = p.shoulder ? 30 : 0, mid = (i: number) => x0 + L * (i + .5), H = 260, my = p.mark === 'zebra' ? 118 : 56;
  const mark = (t: LineType, x: number, i: number) => { const c = PAINT, d = 'M0-10V280'; return <g key={i} transform={`translate(${x} 0)`} stroke={c} stroke-width="3">{t === 'solid' ? <path d={d} /> : t === 'broken' ? <path d={d} stroke-dasharray="18 14" /> : t === 'none' ? null : <><path d={d} transform="translate(-4 0)" stroke-dasharray={t === 'brokensolid' ? '18 14' : undefined} /><path d={d} transform="translate(4 0)" stroke-dasharray={t === 'solidbroken' ? '18 14' : undefined} /></>}</g>; };
  return <svg class="scene-top" viewBox={`0 0 300 ${H}`} aria-hidden="true" focusable="false">
    <rect width="300" height={H} fill={LAND} /><rect x={x0 - 8} y="0" width={W + 16 + sh} height={H} fill={PAVE} /><rect x={x0} y="0" width={W + sh} height={H} fill={ROAD} />
    {p.mark === 'exit' && <><path d={`M${x1 - 2} 0H${x1 + sh}V110Q${x1 + sh + 6} 60 300 30V0z`} fill={LAND} /><path d={`M${x1} 260V150Q${x1 + 4} 96 262 -6H300V70Q${x1 + sh + 14} 130 ${x1 + sh} 260z`} fill={ROAD} /><path d={`M${x1} 150Q${x1 + 6} 92 262 -8`} fill="none" stroke={PAINT} stroke-width="3" /></>}
    {p.mark === 'bus' && <rect x={x1 - L + 2} y="0" width={L - 3} height={H} fill="#a43b32" />}
    <path d={`M${x0 + 3} 0V${H}`} stroke={PAINT} stroke-width="3" />{p.mark === 'exit' ? <path d={`M${x1 - 1} 150V0`} stroke={PAINT} stroke-width="3" /> : <path d={`M${x1 - 3} 0V${H}`} stroke={PAINT} stroke-width="3" />}
    {p.lines.map((t, i) => mark(t, x0 + L * (i + 1), i))}
    {p.mark === 'zebra' && <Zebra x0={x0} x1={x1} y={my - 14} h={28} />}
    {p.mark === 'bus' && <g fill={PAINT} font-size="15" font-weight="700" font-family="Arial, sans-serif" text-anchor="middle"><text x={mid(p.lanes - 1)} y="104">BUS</text><text x={mid(p.lanes - 1)} y="120">ONLY</text></g>}
    {p.mark === 'arrows' && p.arrows?.map((a, i) => <g key={i}>{[120, 40].map(y => <path key={y} d={PAINTED[a]} transform={`translate(${mid(i)} ${y})`} fill={PAINT} stroke={PAINT} stroke-width="4.5" stroke-linejoin="round" />)}</g>)}
    {(p.cars ?? []).map(c => { const back = c.lane < (p.against ?? 0) && c.id !== 'you', x = mid(c.lane), y = c.at * H; return <g key={c.id}>{c.go && <Way d={`M${x} ${y - 22}Q${x} ${y - 44} ${x + (c.go === 'left' ? -1 : 1) * L * .72} ${y - 62}`} x={x + (c.go === 'left' ? -1 : 1) * L * .8} y={y - 68} a={c.go === 'left' ? -42 : 42} c={COLOUR[c.id]} />}<Body x={x} y={y} a={back ? 180 : 0} id={c.id} type={c.type} lights={c.lights} go={c.go} /></g>; })}
  </svg>;
}

/** The picture of a question. The question text says the same, so the picture has no text of its own. */
export function Picture({ pic, label }: { pic: Pic; label?: string }) {
  return pic.t === 'sign' ? <Sign id={pic.id} n={pic.n} label={label} /> : pic.t === 'junction' ? <Junction p={pic} /> : <RoadView p={pic} />;
}
