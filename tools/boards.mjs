// Draws the billboards of data/boards.json with Chromium and packs them. The icons and phone pictures stand in tools/boards.
// node tools/boards.mjs OUT [BASISU] [PNG folder, kept for a look]
// OUT gets NAME.ktx2 (2048 by 732), NAME-p.ktx2 (512 by 768) and all.ktx2, one sheet for the low setting. data/boards_sheet.json says where each picture lies on the sheet.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/* playwright is no part of the game: it may also be installed for the whole computer */ const { chromium } = createRequire(import.meta.url)('playwright');
const here = new URL('.', import.meta.url), [out = 'public/assets/boards', basisu = 'basisu', keep] = process.argv.slice(2), { apps } = JSON.parse(readFileSync(new URL('../data/boards.json', here), 'utf8'));
const b64 = u => readFileSync(new URL(u, here)).toString('base64'), pic = n => `data:image/webp;base64,${b64(`boards/${n}.webp`)}`, font = (f, r) => `@font-face{font-family:R;src:url(data:font/woff2;base64,${b64(`../node_modules/@fontsource-variable/readex-pro/files/readex-pro-${f}-wght-normal.woff2`)});font-weight:160 700;unicode-range:${r}}`;
const WIDE = [2048, 732], TALL = [640, 960];

/** Figures behind the words. W and H are the size of the picture, x the side of the phone. */
const circle = (x, y, r, c, o = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}"/>`, ring = (x, y, r, c, w, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" ${more}/>`;
const ART = {
  dial: (W, H, a, x) => ring(x, H * .52, H * .51, a.accent, H * .045) + ring(x, H * .52, H * .41, a.accent, H * .05, `stroke-dasharray="${H * .008} ${H * .0457}" opacity=".85"`),
  tally: (W, H, a, x) => [-1.5, -.5, .5, 1.5].map(i => `<rect x="${x + i * H * .23 - H * .05}" y="${H * .06}" width="${H * .1}" height="${H * .88}" fill="#fff" opacity=".2"/>`).join('') + `<path d="M${x - H * .5} ${H * .74}L${x + H * .5} ${H * .36}" stroke="#101850" stroke-width="${H * .11}"/>`,
  hill: (W, H, a, x) => circle(x, H * .52, H * .46, '#fff3c4') + `<path d="M0 ${H}V${H * .93}Q${W * .3} ${H * .78} ${W * .55} ${H * .9}T${W} ${H * .8}V${H}Z" fill="#ff9f2e"/>`,
  badge: (W, H, a, x) => { const p = []; for (let i = 0; i < 48; i++) { const r = H * (i % 2 ? .47 : .53), t = i / 48 * Math.PI * 2; p.push(`${(x + Math.cos(t) * r).toFixed(1)},${(H * .52 + Math.sin(t) * r).toFixed(1)}`); } return `<polygon points="${p.join(' ')}" fill="${a.accent}"/>`; },
  play: (W, H, a, x) => `<path d="M${x - H * .42} ${H * .02}L${x + H * .5} ${H * .5}L${x - H * .42} ${H * .98}Z" fill="${a.accent}" stroke="${a.accent}" stroke-width="${H * .08}" stroke-linejoin="round" opacity=".95"/>`,
  suns: (W, H, a, x) => circle(x, H * .56, H * .53, '#ff6a3d') + circle(x, H * .56, H * .43, '#ff9d3a') + circle(x, H * .56, H * .32, '#ffd25a'),
  one: (W, H, a, x) => circle(x, H * .56, H * .53, '#ff6a3d') + circle(x, H * .56, H * .43, '#ff9d3a') + circle(x, H * .56, H * .32, '#ffd25a'),
  forty: (W, H, a, x) => { let s = ''; const n = W > H ? 8 : 5, m = 40 / n, u = Math.min(W * (W > H ? .46 : .92) / n, H * (W > H ? .92 : .52) / m), x0 = W > H ? W - u * n - H * .06 : (W - u * n) / 2, y0 = W > H ? (H - u * m) / 2 : H - u * m - H * .02; for (let i = 0; i < 40; i++) { const cx = x0 + (i % n + .5) * u, cy = y0 + (Math.floor(i / n) + .5) * u, k = i === 27; s += `<clipPath id="c${W}-${i}"><rect x="${cx - u * .43}" y="${cy - u * .43}" width="${u * .86}" height="${u * .86}" rx="${u * .1}"/></clipPath><g clip-path="url(#c${W}-${i})"><rect x="${cx - u / 2}" y="${cy - u / 2}" width="${u}" height="${u}" fill="${['#ff8a4c', '#ffb14a', '#ff6f61', '#f9a03f'][(i * 7) % 4]}"/>${circle(cx, cy + u * .06, u * (.16 + (i * 5) % 3 * .03), '#fff0b0')}<rect x="${cx - u / 2}" y="${cy + u * .1}" width="${u}" height="${u * .5}" fill="${['#3b1a78', '#28306e', '#4a1d63'][(i * 5) % 3]}"/></g>`; } return s; },
  ways: (W, H, a, x) => circle(x, H * .5, H * .54, '#5a13b8'),
  sun: (W, H, a, x) => [.54, .44, .34].map((r, i) => circle(x, H * .7, H * r, a.accent, [.25, .5, 1][i])).join('') + `<rect y="${H * .88}" width="${W}" height="${H * .12}" fill="#08322f"/>`,
  air: (W, H, a) => [0, 1, 2, 3, 4].map(i => `<path d="M${-W * .05} ${H * (.2 + i * .17)}C${W * .25} ${H * (.02 + i * .17)} ${W * .45} ${H * (.42 + i * .15)} ${W * .7} ${H * (.2 + i * .16)}S${W * .95} ${H * (.1 + i * .17)} ${W * 1.05} ${H * (.24 + i * .16)}" fill="none" stroke="${a.accent}" stroke-width="${H * (.014 + i * .006)}" opacity="${.18 + i * .06}" stroke-linecap="round"/>`).join('')
};
const phone = (src, w, x, y, tilt) => `<div class="ph" style="width:${w}px;height:${w * 2.164}px;left:${x - w / 2}px;top:${y}px;border-radius:${w * .15}px;padding:${w * .028}px;transform:rotate(${tilt}deg)"><img src="${pic(src)}" style="border-radius:${w * .125}px"></div>`;
const arrow = (l, c) => `<svg class="ar" viewBox="0 0 100 80"><path d="${l ? 'M96 40H10M44 8L10 40L44 72' : 'M4 40H90M56 8L90 40L56 72'}" fill="none" stroke="${c}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
/** The rows of a line. On the board about left and right each row has its arrow, which shows the real side in both languages. */
const rows = (l, k, a) => l[k].map((t, i) => `<div>${t}${l.art === 'ways' ? arrow(i === 0, k === 'en' ? a.accent : a.accent) : ''}</div>`).join('');
/** flip: the phone stands on the left. Every second line of an app has it there. */
function face(a, l, tall, flip) {
  const [W, H] = tall ? TALL : WIDE, two = l.shots.length > 1, bare = !l.shots.length || l.art === 'forty', px = tall ? W / 2 : flip ? W * (two ? .195 : .175) : W * .825, name = `<div class="name"><img src="${pic(a.id)}"><b>${a.name}</b></div>`;
  let phones = ''; if (!bare) phones = tall ? (two ? phone(l.shots[0], 236, W * .3, H * .6, -9) + phone(l.shots[1], 236, W * .7, H * .6, 9) : phone(l.shots[0], 340, W / 2, H * .57, 0)) : two ? phone(l.shots[0], 270, px - 160, 120, -10) + phone(l.shots[1], 270, px + 160, 120, 10) : phone(l.shots[0], 430, px, 66, flip ? 7 : -7);
  const art = `<svg class="bg" viewBox="0 0 ${W} ${H}">${ART[l.art](W, tall ? (bare ? H : H * .47) : H, a, px)}</svg>`, bg = tall && !bare ? `<div style="position:absolute;left:0;right:0;top:${H * .53}px;height:${H * .47}px;overflow:hidden">${art.replace(`viewBox="0 0 ${W} ${H}"`, `viewBox="0 0 ${W} ${H * .47}" style="height:100%"`)}</div>` : art;
  const box = tall ? `left:36px;right:36px;top:34px;height:${H * (bare ? .42 : .49)}px` : l.art === 'forty' ? `left:70px;width:${W * .43}px;top:44px;bottom:44px` : bare ? 'left:90px;right:90px;top:44px;bottom:44px' : `${flip ? 'right' : 'left'}:70px;width:${W * (two ? .575 : .59)}px;top:44px;bottom:44px`;
  return `<div class="b ${tall ? 'tall' : 'wide'} ${bare && !tall && l.art !== 'forty' ? 'bare' : ''}" style="width:${W}px;height:${H}px;background:${a.ground};color:${a.ink};--ac:${a.accent}">${bg}${phones}<div class="t" style="${box}"><div class="en fit">${rows(l, 'en', a)}</div><div class="ara fit" dir="rtl" lang="ar">${rows(l, 'ar', a)}</div>${name}</div></div>`;
}
const css = `${font('latin', 'U+0-5FF')}${font('arabic', 'U+600-6FF,U+FB50-FEFF')}*{box-sizing:border-box;margin:0}body{font-family:R;font-weight:700}
.b{position:relative;overflow:hidden}.bg{position:absolute;inset:0;width:100%;height:100%}.ph{position:absolute;background:#0b0b0e;box-shadow:0 0 0 3px #55565c}.ph img{width:100%;height:100%;display:block;object-fit:cover}
.t{position:absolute;display:flex;flex-direction:column;justify-content:space-between}.fit>div{white-space:nowrap;width:max-content}.en{letter-spacing:-.025em;line-height:1.02}.ara{line-height:1.22;color:var(--ac);width:100%}.name{display:flex;align-items:center;gap:22px;font-size:66px;line-height:1}.name img{width:104px;height:104px;border-radius:24px;box-shadow:0 0 0 4px #ffffff55}
.wide .ara{display:flex;gap:.3em}.bare .t{align-items:center}.bare .ara{justify-content:center}.tall .name{font-size:42px;gap:14px;position:absolute;left:0;bottom:-10px}.tall .name img{width:62px;height:62px;border-radius:15px}.tall .t{justify-content:flex-start;gap:14px}.ar{height:.62em;margin:0 .22em;vertical-align:-.02em}`;
/** Sheet of the low setting: four wide pictures in a row, below them the tall ones. */
const lines = apps.flatMap(a => a.lines.map((l, i) => ({ a, l, flip: i % 2 === 1 }))), C = [1024, 368], P = [256, 384], G = 4, W = 4 * C[0], tallTop = Math.ceil(lines.length / 4) * C[1], H = tallTop + Math.ceil(lines.length / 16) * P[1], sheet = {};
lines.forEach(({ l }, i) => { const x = i % 4 * C[0], y = Math.floor(i / 4) * C[1], u = i % 16 * P[0], v = tallTop + Math.floor(i / 16) * P[1], r = q => Math.round(q * 1e6) / 1e6; sheet[l.id] = [[r((x + G) / W), r(1 - (y + C[1] - 1) / H), r((C[0] - 2 * G) / W), r((C[1] - 2) / H)], [r((u + G) / W), r(1 - (v + P[1] - 1) / H), r((P[0] - 2 * G) / W), r((P[1] - 2) / H)]]; });

const T = mkdtempSync(join(tmpdir(), 'boards-')), png = keep ? resolve(keep) : T; mkdirSync(png, { recursive: true }); mkdirSync(out, { recursive: true });
const br = await chromium.launch(), p = await br.newPage({ viewport: { width: 2048, height: 1000 } });
await p.setContent(`<style>${css}</style>${lines.map(({ a, l, flip }) => `<div id="${l.id}">${face(a, l, false, flip)}</div><div id="${l.id}-p">${face(a, l, true, flip)}</div>`).join('')}`); await p.evaluate(() => document.fonts.ready);
// Letters as large as the room allows: first the width, then both languages together the height.
const small = await p.evaluate(() => { const bad = []; for (const t of document.querySelectorAll('.t')) {
  const [e, r] = t.querySelectorAll('.fit'), tall = !!t.closest('.tall'), name = t.querySelector('.name').offsetHeight, w = q => { const l = [...q.children].map(c => c.getBoundingClientRect().width); return !tall && q === r ? l.reduce((a, b) => a + b, 0) + (l.length - 1) * .3 * parseFloat(getComputedStyle(q).fontSize) : Math.max(...l); };
  e.style.fontSize = r.style.fontSize = '100px'; let a = 100 * t.clientWidth / w(e), b = Math.min(100 * t.clientWidth / w(r), a * (tall ? .9 : 1.05)); a = Math.min(a, b * 1.75, t.clientHeight * (tall ? .27 : .34)); b = Math.min(b, a); const put = () => { e.style.fontSize = a + 'px'; r.style.fontSize = b + 'px'; }; put();
  while (e.offsetHeight + r.offsetHeight + name + (tall ? 28 : 24) > t.clientHeight) { a *= .98; b *= .98; put(); } if (b < (tall ? 40 : 84)) bad.push([t.closest('[id]').id, a | 0, b | 0].join(' ')); } return bad; });
if (small.length) console.log('small letters:', small.join(', '));
for (const { l } of lines) for (const k of ['', '-p']) await p.locator(`[id="${l.id}${k}"] > .b`).screenshot({ path: join(png, `${l.id}${k}.png`) });
const im = f => `data:image/png;base64,${readFileSync(join(png, f)).toString('base64')}`; await p.setViewportSize({ width: W, height: H });
await p.setContent(`<style>*{margin:0}img{position:absolute;image-rendering:auto}</style>${lines.map(({ l }, i) => `<img src="${im(`${l.id}.png`)}" style="left:${i % 4 * C[0]}px;top:${Math.floor(i / 4) * C[1]}px;width:${C[0]}px;height:${C[1]}px"><img src="${im(`${l.id}-p.png`)}" style="left:${i % 16 * P[0]}px;top:${tallTop + Math.floor(i / 16) * P[1]}px;width:${P[0]}px;height:${P[1]}px">`).join('')}`); await p.screenshot({ path: join(png, 'all.png') }); await br.close();
writeFileSync(new URL('../data/boards_sheet.json', here), JSON.stringify(sheet).replaceAll('],"', ']],\n "').replaceAll(']]],', ']],') + '\n');
let sum = 0; for (const n of [...lines.flatMap(({ l }) => [l.id, `${l.id}-p`]), 'all']) { const f = join(out, `${n}.ktx2`); execFileSync(basisu, ['-ktx2', ...(n.endsWith('-p') ? ['-resample', '512', '768'] : []), '-mipmap', '-ktx2_zstandard_level', '18', '-q', '105', '-max_endpoints', '4000', '-max_selectors', '4000', '-no_alpha', join(png, `${n}.png`), '-output_file', f], { stdio: 'ignore' }); sum += statSync(f).size; }
rmSync(T, { recursive: true }); console.log(`${lines.length} lines, ${(sum / 1048576).toFixed(2)} MB, sheet ${W} by ${H}`);
