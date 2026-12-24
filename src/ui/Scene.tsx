/** Dusk over a Dubai highway. Shown while no 3D scene exists: loading, first start and errors. */
const TOWERS: [x: number, w: number, h: number][] = [[40, 46, 90], [92, 34, 140], [134, 52, 76], [196, 30, 168], [232, 44, 112], [300, 38, 190], [346, 28, 138], [386, 54, 96], [470, 32, 210], [508, 40, 150], [560, 34, 118], [640, 30, 82], [980, 40, 120], [1028, 32, 176], [1066, 48, 104], [1140, 34, 220], [1180, 36, 160], [1240, 52, 92], [1300, 30, 184], [1342, 44, 128], [1410, 36, 150], [1460, 60, 84], [1530, 34, 132]];
const LAMPS = Array.from({ length: 9 }, (_, i) => 1 / (1 + i * .62));

export function Scene({ dashes = 0 }: { /** how much of the lane line is lit, 0 to 1 */ dashes?: number }) {
  const lane = (off: number, lit: boolean) => Array.from({ length: 11 }, (_, i) => {
    const a = 1 / (1 + i * .55), b = 1 / (1 + i * .55 + .24), x = (t: number, d: number) => 800 + (off + d) * 1500 * t, y = (t: number) => 560 + 420 * t;
    return <path key={`${off}${i}`} fill={lit && (11 - i) / 11 <= dashes ? '#f5a623' : '#e9eee8'} opacity={lit || !dashes ? .95 : .55} d={`M${x(a, -.006)} ${y(a)}L${x(b, -.006)} ${y(b)}L${x(b, .006)} ${y(b)}L${x(a, .006)} ${y(a)}Z`} />;
  });
  return <svg class="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#123f4c" /><stop offset=".45" stop-color="#4b8586" /><stop offset=".78" stop-color="#dcc59b" /><stop offset="1" stop-color="#f0c078" /></linearGradient>
      <linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6c6c" /><stop offset=".35" stop-color="#2c4148" /><stop offset="1" stop-color="#15282f" /></linearGradient>
      <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f9490" /><stop offset="1" stop-color="#c7b892" /></linearGradient>
    </defs>
    <rect width="1600" height="566" fill="url(#sky)" /><circle cx="1010" cy="478" r="46" fill="#fbe6b6" />
    <g fill="url(#fade)">{TOWERS.map(([x, w, h]) => <rect key={x} x={x - 10} y={566 - h * 1.25} width={w * 1.2} height={h * 1.25} opacity=".55" />)}</g>
    <path fill="#4a7476" d="M716 566l6-120 8-6 4-96 7-6 3-104 4 104 7 6 4 96 8 6 6 120z" />
    <g fill="#3d6467">{TOWERS.map(([x, w, h], i) => <path key={x} d={i % 3 ? `M${x} 566V${566 - h}h${w}V566z` : `M${x} 566V${582 - h}l${w}-16V566z`} />)}</g>
    <rect y="560" width="1600" height="340" fill="#b39f78" /><path fill="#93876b" d="M0 560h1600v26H0z" />
    <path fill="url(#road)" d="M790 560h20L1720 900H-120z" /><path fill="#e8b23c" d="M790 560h1.5L-96 900h-24zM810 560h-1.5L1696 900h24z" />
    {lane(-.19, false)}{lane(0, true)}{lane(.19, false)}
    <g fill="none" stroke="#2b4b50">{LAMPS.map(t => <path key={t} stroke-width={10 * t + .8} d={`M${800 + 905 * t} ${560 + 300 * t}V${560 - 520 * t}h${-120 * t}M${800 - 905 * t} ${560 + 300 * t}V${560 - 520 * t}h${120 * t}`} />)}</g>
    <g fill="#ffd488">{LAMPS.map(t => <g key={t}><rect x={800 + 740 * t} y={557 - 520 * t} width={60 * t} height={9 * t + 1} /><rect x={800 - 800 * t} y={557 - 520 * t} width={60 * t} height={9 * t + 1} /></g>)}</g>
  </svg>;
}
