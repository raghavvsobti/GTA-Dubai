import * as THREE from 'three';
import { env } from './env';

/** Printed posters in the lit case at the end of a bus shelter, both faces. The brands and places to visit are made up or public sights. One small picture, one draw call. */
interface Poster { sky: [string, string]; ink: string; head: string; ar: string; foot: string; draw(g: CanvasRenderingContext2D): void }
const W = 384, H = 512, dot = (g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const shape = (g: CanvasRenderingContext2D, c: string, p: number[]) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); };
const dune = (g: CanvasRenderingContext2D, c: string, y: number, a: number, b: number) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * .3, y - a, W * .6, y + b, W, y - a * .4); g.lineTo(W, H); g.lineTo(0, H); g.fill(); };
export const POSTERS: readonly Poster[] = [
  { sky: ['#f7b267', '#e8604c'], ink: '#fff6e6', head: 'Sunrise on the dunes', ar: 'شروق الشمس على الكثبان', foot: 'Al Marmoom · every morning', draw(g) { dot(g, 262, 236, 46, '#ffe9b8'); dune(g, '#c8553d', 300, 60, 40); dune(g, '#a63d2f', 350, -30, 60); dune(g, '#7c2a26', 420, 50, 10); } },
  { sky: ['#bfe6ea', '#e9f6f2'], ink: '#134e5e', head: 'Frosty Camel', ar: 'فروستي كاميل', foot: 'Date & saffron ice cream', draw(g) { shape(g, '#d99a4e', [142, 300, 242, 300, 192, 440]); g.strokeStyle = '#b87a35'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(152 + i * 24, 302); g.lineTo(178 + i * 12, 392); g.stroke(); } dot(g, 158, 280, 42, '#f6d9a8'); dot(g, 226, 280, 42, '#e8a0a8'); dot(g, 192, 226, 46, '#fff3dc'); dot(g, 192, 180, 11, '#a3283a'); } },
  { sky: ['#0f2f57', '#2b6a8f'], ink: '#ffffff', head: 'Cross the Creek', ar: 'اعبر الخور', foot: 'By abra · Deira and Bur Dubai', draw(g) { dot(g, 300, 190, 24, '#f3e2b0'); for (const [x, h] of [[20, 70], [70, 100], [118, 60], [170, 120], [226, 80], [280, 105], [330, 65]]) shape(g, '#0a2342', [x, 330, x, 330 - h, x + 40, 330 - h, x + 40, 330]); shape(g, '#1d5273', [0, 330, W, 330, W, H, 0, H]); shape(g, '#8a5a34', [70, 356, 314, 356, 282, 392, 104, 392]); shape(g, '#e8dcc0', [116, 304, 270, 304, 262, 314, 124, 314]); for (const x of [128, 192, 256]) shape(g, '#5d3b20', [x, 312, x + 5, 312, x + 5, 358, x, 358]); } },
  { sky: ['#f4f1e4', '#dfe9c9'], ink: '#24502f', head: 'Bahr Market', ar: 'بحر ماركت', foot: 'Fresh every day', draw(g) { for (const [x, y, r, c] of [[130, 300, 52, '#e2902f'], [232, 306, 58, '#c9372c'], [180, 226, 50, '#8db43a'], [286, 246, 34, '#f2c230'], [88, 236, 30, '#7a3f8c']] as const) { dot(g, x, y, r, c); dot(g, x - r * .3, y - r * .34, r * .22, '#ffffff66'); } shape(g, '#a9743f', [62, 350, 322, 350, 300, 424, 84, 424]); } },
];
function picture() {
  const c = document.createElement('canvas'); c.width = W * POSTERS.length; c.height = H; const g = c.getContext('2d')!; g.textAlign = 'center';
  POSTERS.forEach((p, i) => {
    g.save(); g.beginPath(); g.rect(i * W, 0, W, H); g.clip(); g.translate(i * W, 0); const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, p.sky[0]); s.addColorStop(1, p.sky[1]); g.fillStyle = s; g.fillRect(0, 0, W, H); p.draw(g); g.fillStyle = p.ink;
    const put = (t: string, y: number, px: number, w: number) => { let f = px; do g.font = `${w} ${f}px "Noto Sans", "Noto Sans Arabic", Arial, sans-serif`; while (g.measureText(t).width > W - 44 && --f > 12); g.fillText(t, W / 2, y); };
    put(p.head, 64, 42, 700); put(p.ar, 116, 40, 700); g.fillStyle = i === 3 || i === 1 ? p.ink : '#ffffff'; put(p.foot, H - 26, 24, 600); g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Two faces, matched to the case of the shelter model (pipeline model busShelter: x -2.68 and -2.52, 1.5 m by 2 m). */
export function posterMesh(cap: number): THREE.InstancedMesh {
  const a = new THREE.PlaneGeometry(1.46, 1.95).rotateY(-Math.PI / 2).translate(-2.688, 1.4, 0), b = new THREE.PlaneGeometry(1.46, 1.95).rotateY(Math.PI / 2).translate(-2.512, 1.4, 0), g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) { const p = a.attributes[k], q = b.attributes[k]; g.setAttribute(k, new THREE.BufferAttribute(new Float32Array([...p.array, ...q.array]), p.itemSize)); } g.setAttribute('aFace', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 1, 1, 1, 1]), 1)); g.setIndex([...a.index!.array, ...Array.from(b.index!.array, i => i + 4)]);
  const map = picture(), m = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, roughness: .25 });
  m.onBeforeCompile = s => { s.uniforms.uNight = env.uNight; /* the heading picks the poster: it stays the same when the origin moves */ s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFace;').replace('#include <uv_vertex>', `#include <uv_vertex>
 { float pick=floor(fract(sin(dot(instanceMatrix[0].xz,vec2(41.3,27.9)))*913.7+aFace*.37)*${POSTERS.length}.); vec2 q=vec2((uv.x+pick)/${POSTERS.length}.,uv.y); vMapUv=q; vEmissiveMapUv=q; }`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance*=mix(.10,1.15,uNight);'); };
  m.customProgramCacheKey = () => 'poster'; const o = new THREE.InstancedMesh(g, m, cap); o.count = 0; o.frustumCulled = false; o.name = 'posters'; return o;
}
