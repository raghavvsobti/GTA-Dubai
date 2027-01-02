// The map: every road of the game on a canvas, and the drive from the Burj Khalifa to the place you pick.
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const bar = document.querySelector('header'), onScroll = () => bar.classList.toggle('on', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true }); onScroll();

// Paint: swap a picture only once the new one has loaded, so no car blinks.
document.querySelectorAll('input[name=paint]').forEach(i => i.onchange = () => document.querySelectorAll('[data-car]').forEach(img => {
  const src = `img/cars/${img.dataset.car}-${i.value}.webp`, next = new Image();
  img.dataset.want = src; next.onload = () => { if (img.dataset.want === src) { img.loading = 'eager'; img.src = src; } }; next.src = src;
}));
// The browser can remember the last paint after a reload.
document.querySelector('input[name=paint]:checked')?.dispatchEvent(new Event('change'));

const canvas = $('roads'), ctx = canvas.getContext('2d'), still = document.createElement('canvas'), pen = still.getContext('2d');
const line = (list, path = new Path2D()) => { for (const l of list) { let x = l[0], y = l[1]; path.moveTo(x, y); for (let i = 2; i < l.length; i += 2) path.lineTo(x += l[i], y += l[i + 1]); } return path; };
const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
let W = 0, H = 0, dpr = 1, big, mid, small, places, now, view, from, to, t0 = 0, drive = 0, hover = null, raf = 0;

/** Where the map may sit: left of the card on a wide screen, the whole canvas on a phone. */
const room = () => innerWidth > 1000 ? { x: Math.max(50, (W - 1480) / 2 + 40), y: H * .38, w: W - 50 - 480 - Math.max(0, W - 1480), h: H * .56 } : { x: 34, y: 34, w: W - 68, h: H - 64 };
function fit(p) {
  const r = room(); let [a, b, c, d] = [-521, -521, -1059, -1059];
  for (let i = 0; i < p.pts.length; i += 2) { a = Math.min(a, p.pts[i]); b = Math.max(b, p.pts[i]); c = Math.min(c, p.pts[i + 1]); d = Math.max(d, p.pts[i + 1]); }
  const s = Math.min(r.w / Math.max(b - a, 2600), r.h / Math.max(d - c, 1500)) * .9;
  return { s, x: r.x + r.w / 2 - (a + b) / 2 * s, y: r.y + r.h / 2 + (c + d) / 2 * s };
}
function roads(g, v, full) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0c464a'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(v.s * dpr, 0, 0, -v.s * dpr, v.x * dpr, v.y * dpr); g.lineJoin = g.lineCap = 'round';
  const near = Math.min(1, v.s / .1);
  if (full && small) { g.strokeStyle = `rgba(160,214,206,${.16 + .2 * near})`; g.lineWidth = .7 / v.s; g.stroke(small); }
  g.strokeStyle = `rgba(186,228,221,${.34 + .26 * near})`; g.lineWidth = .9 / v.s; g.stroke(mid);
  g.strokeStyle = '#e3f4f0'; g.lineWidth = 1.5 / v.s; g.stroke(big);
}
const at = (v, x, y) => [x * v.s + v.x, v.y - y * v.s];
function tag(text, x, y, strong) {
  ctx.font = `${strong ? 700 : 600} 16px Overpass, sans-serif`; const w = ctx.measureText(text).width + 20, left = Math.max(6, Math.min(W - w - 6, x - w / 2)), top = y - 42 < 6 ? y + 14 : y - 42;
  ctx.fillStyle = strong ? '#f5a623' : '#f7faf8'; ctx.beginPath(); ctx.roundRect(left, top, w, 29, 7); ctx.fill(); ctx.fillStyle = '#0d2023'; ctx.fillText(text, left + 10, top + 21);
}
function frame(t) {
  raf = 0; if (!view || !W) return;
  const k = calm ? 1 : Math.min(1, (t - t0) / 900), moving = k < 1, e = ease(k);
  if (moving) { const s = from.s * (to.s / from.s) ** e, f = Math.abs(to.s - from.s) < 1e-6 ? e : (s - from.s) / (to.s - from.s); view = { s, x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f }; roads(ctx, view, false); }
  else { if (view !== to || !still.ok) { view = to; roads(pen, view, true); still.ok = true; } ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(still, 0, 0); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = 'italic 300 19px Overpass, sans-serif'; ctx.fillStyle = 'rgba(200,232,227,.62)'; if (view.s > .13) { const sea = at(view, -2900, -1500); ctx.fillText('Arabian Gulf', sea[0], sea[1]); }
  // The drive
  drive = calm ? 1 : Math.max(0, Math.min(1, (t - t0 - 650) / 1700)); const p = now.pts, all = now.sum[now.sum.length - 1] || 0, go = all * ease(drive); let head = at(view, p[0] ?? now.x, p[1] ?? now.y);
  if (p.length > 2) {
    ctx.beginPath(); ctx.moveTo(...head);
    for (let i = 1; i < now.sum.length; i++) { const a = now.sum[i - 1], b = now.sum[i], f = b > go ? (go - a) / (b - a || 1) : 1, x = p[i * 2 - 2] + (p[i * 2] - p[i * 2 - 2]) * f, y = p[i * 2 - 1] + (p[i * 2 + 1] - p[i * 2 - 1]) * f; head = at(view, x, y); ctx.lineTo(...head); if (f < 1) break; }
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = '#0c464a'; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = '#f5a623'; ctx.lineWidth = 4.5; ctx.stroke();
  }
  for (const q of places) { const [x, y] = at(view, q.x, q.y); if (x < -9 || y < -9 || x > W + 9 || y > H + 9) continue; ctx.beginPath(); ctx.arc(x, y, q === hover ? 6.5 : 4, 0, 7); ctx.fillStyle = '#ffd78d'; ctx.fill(); ctx.strokeStyle = '#0c464a'; ctx.lineWidth = 1.5; ctx.stroke(); }
  const start = at(view, places[0].x, places[0].y); ctx.beginPath(); ctx.arc(...start, 7, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#0c464a'; ctx.lineWidth = 2.5; ctx.stroke();
  if (now.n !== 1) { ctx.beginPath(); ctx.arc(...head, 9, 0, 7); ctx.fillStyle = '#f5a623'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
  const end = at(view, now.x, now.y), crowd = now.n !== 1 && Math.hypot(end[0] - start[0], end[1] - start[1]) < 120; if (!crowd) tag('Burj Khalifa', ...start); if (drive > .97 && now.n !== 1) tag(now.name, ...end, true);
  if (hover && hover !== now) tag(hover.name, ...at(view, hover.x, hover.y));
  if (moving || drive < 1) ask();
}
const ask = () => { raf ||= requestAnimationFrame(frame); };
function go(n, silent) {
  now = places.find(p => p.n === n) ?? places[2];
  if (!now.pts) { now.pts = []; now.sum = []; let x = 0, y = 0, d = 0; for (let i = 0; i < now.r.length; i += 2) { const a = now.r[i], b = now.r[i + 1]; if (i) d += Math.hypot(a, b); x += a; y += b; now.pts.push(x, y); now.sum.push(d); } }
  from = view ?? { ...fit(now) }; to = fit(now); view ??= to; t0 = performance.now(); ask(); if (silent) return;
  $('to').textContent = now.name; $('km').textContent = now.n === 1 ? 'Every drive here starts at this tower' : `${now.km} km by road`; $('look').textContent = now.look; $('place').value = now.n;
  const src = `img/places/${String(now.n).padStart(3, '0')}.webp`, img = new Image(), me = now; img.onload = () => { if (now === me) { $('shot').src = src; $('shot').alt = `${me.name} in the game`; } }; img.src = src;
}
function size() {
  const say = document.querySelector('.say'), narrow = innerWidth <= 1000; canvas.parentElement.style.setProperty('--top', narrow ? `${say.offsetTop + say.offsetHeight + 10}px` : '0px');
  W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); canvas.width = still.width = W * dpr; canvas.height = still.height = H * dpr; still.ok = false;
  if (now) { view = to = from = fit(now); t0 = -1e5; ask(); }
}
const pick = (e, r) => { const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, d = r; for (const p of places ?? []) { const [u, v] = at(view, p.x, p.y), k = Math.hypot(u - x, v - y); if (k < d) { d = k; best = p; } } return best; };
canvas.addEventListener('pointermove', e => { if (!view || e.pointerType === 'touch') return; const h = pick(e, 18); if (h !== hover) { hover = h; canvas.style.cursor = h ? 'pointer' : ''; ask(); } });
canvas.addEventListener('pointerleave', () => { hover = null; if (view) ask(); });
canvas.addEventListener('click', e => { const p = view && pick(e, 30); if (p) go(p.n); });
$('place').onchange = e => places && go(+e.target.value);
$('any').onclick = () => { if (!places) return; let n; do n = 2 + Math.floor(Math.random() * 98); while (n === now.n); go(n); };

const get = f => fetch(f).then(r => { if (!r.ok) throw Error(f); return r.json(); });
async function open() {
  const [r, p] = await Promise.all([get('map/roads.json'), get('map/places.json'), document.fonts?.ready]); big = line(r.big); mid = line(r.mid); places = p; size(); addEventListener('resize', size); go(+$('place').value || 3, $('place').value === '3');
  small = line((await get('map/streets.json')).small); still.ok = false; ask();
}
new IntersectionObserver((seen, me) => { if (seen.some(s => s.isIntersecting)) { me.disconnect(); open().catch(() => { canvas.hidden = true; }); } }, { rootMargin: '500px' }).observe($('map'));
// The first drive waits until the map is on the screen.
new IntersectionObserver((seen, me) => { if (seen.some(s => s.isIntersecting) && now) { me.disconnect(); view = to; t0 = performance.now() - 500; ask(); } }, { threshold: .35 }).observe($('map'));
