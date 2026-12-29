import * as THREE from 'three';
import sheetFile from '../../data/boards_sheet.json';
import { adPosts, PLACES, shown, tall, type AdPlace } from '../core/boardsAds';
import { env } from './env';
import { build, faces, FULL, Steel } from './boardsKit';
import { unpacker } from './ktx';
import type { Scene3 } from './scene';

const SHEET = sheetFile as unknown as Record<string, [wide: number[], tall: number[]]>;
/** How far a board is drawn, and how much earlier its picture is asked for, metres. */
export const REACH = { low: 700, medium: 1000, high: 1500, ultra: 1800 } as const, EARLY = 350, MOVE = 60;
export const adFile = (id: string, high: boolean) => `./assets/boards/${high ? id : 'all'}.ktx2`;

const glow = 'float look=mix(1.05-.5*vLook.y,.92,vLook.x);totalEmissiveRadiance+=diffuseColor.rgb*(uNight*look*.62+vLook.x*.12);';
function patch(m: THREE.MeshStandardMaterial, key: string, vert: string, head: string, frag: (f: string) => string, more: Record<string, THREE.IUniform> = {}) {
  m.customProgramCacheKey = () => key; m.onBeforeCompile = s => { s.uniforms.uNight = env.uNight; Object.assign(s.uniforms, more); const [a, b] = vert.split('|'); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${a}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${b}`); s.fragmentShader = frag(s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uNight;${head}`)); }; return m;
}
const LOOK = 'attribute vec2 aLook;varying vec2 vLook;|vLook=aLook;';
/** Printed picture. It shines a little by itself at night, so no lamp is needed. */
const paper = (map: THREE.Texture) => patch(new THREE.MeshStandardMaterial({ map, roughness: .5 }), 'ad-paper', LOOK, 'varying vec2 vLook;', f => f.replace('#include <emissivemap_fragment>', glow));
interface Screen { place: AdPlace; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; u: { uNext: { value: THREE.Texture | null }; uFrom: { value: THREE.Vector4 }; uTo: { value: THREE.Vector4 }; uMix: { value: number } } }
interface Pic { t: THREE.Texture | null; lost: boolean }

/** Billboards around the player: one mesh for all steel, one for each picture on High, one for all pictures on Low, and one for a large screen that is near. */
export class AdBoards {
  private group = new THREE.Group(); private pics = new Map<string, Pic>(); private body: THREE.Mesh | null = null; private meshes: THREE.Mesh[] = []; private screens: Screen[] = []; private near: AdPlace[] = []; private steel: THREE.MeshStandardMaterial; private papers = new Map<string, THREE.MeshStandardMaterial>(); private px = 1e9; private py = 0; private dirty = true; private x0 = 0; private y0 = 0; private high: boolean;
  readonly stats = { near: 0, built: 0, ms: 0 };
  constructor(private s: Scene3, private places: readonly AdPlace[] = PLACES) {
    this.high = s.tier.name !== 'low'; this.group.name = 'ads'; s.scene.add(this.group); s.world.standing.set('ads', adPosts(places)); s.onRebase.push(() => this.seat());
    this.steel = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .15 }), 'ad-steel', 'attribute vec2 aSteel;varying vec2 vSteel;|vSteel=aSteel;', 'varying vec2 vSteel;', f => f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vSteel.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vSteel.x*uNight;'));
  }
  private seat() { for (const o of this.group.children) this.s.p(this.x0, this.y0, 0, o.position); }
  /** x, y: where the camera is. */
  update(x: number, y: number) {
    const s = this.s, high = s.tier.name !== 'low'; if (high !== this.high) { this.high = high; this.near = []; this.clear(); for (const p of this.pics.values()) p.t?.dispose(); this.pics.clear(); for (const m of this.papers.values()) m.dispose(); this.papers.clear(); this.dirty = true; }
    if (this.dirty || Math.hypot(x - this.px, y - this.py) > MOVE) this.look(x, y); if (this.screens.length) this.turn(performance.now() / 1000);
  }
  private look(x: number, y: number) {
    this.px = x; this.py = y; const R = REACH[this.s.tier.name], d = (q: AdPlace) => Math.hypot(q.x - x, q.y - y) * (q.k === 'city' ? 3 : 1), want = new Set<string>(), near = this.places.filter(q => { const a = d(q); if (a < R + EARLY) for (const n of this.names(q)) want.add(n); return a < R; });
    for (const n of want) this.fetch(n); if (this.high) for (const [n, p] of this.pics) if (!want.has(n) && p.t) { this.papers.get(n)?.dispose(); this.papers.delete(n); p.t.dispose(); this.pics.delete(n); }
    const other = near.length !== this.near.length || near.some((q, i) => q !== this.near[i]); if (other) { this.near = near; this.stand(); } if (other || this.dirty) this.hang(); this.dirty = false;
  }
  private names(q: AdPlace) { return this.high ? q.l.map(l => tall(q.k) ? `${l}-p` : l) : ['all']; }
  private fetch(n: string) {
    if (this.pics.has(n)) return; const p: Pic = { t: null, lost: false }; this.pics.set(n, p); unpacker(this.s.renderer).loadAsync(new URL(adFile(n, this.high), document.baseURI).href).then(t => { if (this.pics.get(n) !== p) { t.dispose(); return; } t.anisotropy = Math.max(2, this.s.tier.aniso); /* the sharp steps go to the card now, not in the picture that first shows the board */ this.s.renderer.initTexture(t); p.t = t; this.dirty = true; }, e => { p.lost = true; console.debug('board picture', n, e); setTimeout(() => { if (this.pics.get(n) === p) this.pics.delete(n); this.dirty = true; }, 20000); });
  }
  private clear() { for (const m of this.meshes) { m.geometry.dispose(); m.removeFromParent(); } for (const q of this.screens) { q.mesh.geometry.dispose(); q.mesh.material.dispose(); q.mesh.removeFromParent(); } this.meshes = []; this.screens = []; }
  private put<T extends THREE.Mesh>(m: T, cast: boolean) { m.castShadow = cast; m.receiveShadow = true; this.s.p(this.x0, this.y0, 0, m.position); this.group.add(m); return m; }
  private cell(q: AdPlace, l: string) { return this.high ? FULL : SHEET[l][tall(q.k) ? 1 : 0]; }
  /** The steel. Only when other boards are near. */
  private stand() {
    const t0 = performance.now(); if (this.body) { this.body.geometry.dispose(); this.body.removeFromParent(); this.body = null; } this.stats.near = this.near.length; if (!this.near.length) return;
    this.x0 = Math.round(this.near[0].x); this.y0 = Math.round(this.near[0].y); const st = new Steel(this.x0, this.y0); for (const q of this.near) build(st, q, this.high); this.body = this.put(new THREE.Mesh(st.geometry(), this.steel), true); this.stats.built++; this.stats.ms = performance.now() - t0;
  }
  /** The pictures that are here. */
  private hang() {
    this.clear(); const st = new Steel(this.x0, this.y0), by = new Map<string, { q: AdPlace; back?: boolean; cell: readonly number[] }[]>(), add = (q: AdPlace, l: string, back = false) => { const n = this.high ? tall(q.k) ? `${l}-p` : l : 'all'; (by.get(n) ?? by.set(n, []).get(n)!).push({ q, back, cell: this.cell(q, l) }); };
    for (const q of this.near) { if (q.k === 'screen') { this.screen(q); continue; } add(q, q.l[0]); if (q.k === 'city') add(q, q.l[1] ?? q.l[0], true); }
    for (const [n, l] of by) { const t = this.pics.get(n)?.t; if (!t) continue; let m = this.papers.get(n); if (!m) this.papers.set(n, m = paper(t)); this.meshes.push(this.put(new THREE.Mesh(faces(st, l), m), false)); }
  }
  private screen(q: AdPlace) {
    const first = this.names(q).map(n => this.pics.get(n)?.t).find(Boolean); if (!first) return; const u = { uNext: { value: first as THREE.Texture | null }, uFrom: { value: new THREE.Vector4() }, uTo: { value: new THREE.Vector4() }, uMix: { value: 0 } };
    const m = patch(new THREE.MeshStandardMaterial({ map: first, roughness: .6 }), 'ad-screen', LOOK, 'varying vec2 vLook;uniform sampler2D uNext;uniform vec4 uFrom,uTo;uniform float uMix;', f => f.replace('#include <map_fragment>', '{vec2 a=uFrom.xy+vMapUv*uFrom.zw,b=uTo.xy+vMapUv*uTo.zw;diffuseColor.rgb=mix(texture2D(map,a).rgb,texture2D(uNext,b).rgb,uMix);}').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*mix(.42,.8,uNight);diffuseColor.rgb*=.35;'), u);
    const st = new Steel(this.x0, this.y0), mesh = this.put(new THREE.Mesh(faces(st, [{ q, cell: FULL }]), m), false) as Screen['mesh']; this.screens.push({ place: q, mesh, u });
  }
  /** The next picture comes with a soft change of 0.6 s every 8 s. A picture that is not here yet is left out. */
  private turn(time: number) {
    for (const { place: q, mesh, u } of this.screens) {
      const here = q.l.filter(l => this.pics.get(this.high ? l : 'all')?.t); if (!here.length) continue; const { a, b, mix } = shown(here.length, time, this.s.calm), t = (l: string) => this.pics.get(this.high ? l : 'all')!.t!, c = (l: string, v: THREE.Vector4) => { const [x, y, w, h] = this.cell(q, l); /* vMapUv.y runs from the top of the picture */ v.set(x, 1 - y - h, w, h); };
      mesh.material.map = t(here[a]); u.uNext.value = t(here[b]); c(here[a], u.uFrom.value); c(here[b], u.uTo.value); u.uMix.value = mix;
    }
  }
}
