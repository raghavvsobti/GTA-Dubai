/** Downtown and around: facades 30 to 39, the show of the Dubai Fountain, the waterfall at the canal, flags and lights. Models: pipeline/blender/sights_downtown.py. */
import * as THREE from 'three';
import type { SightGroup } from '../landmarks';
import { env } from '../../materials';
import type { Tier } from '../../scene';
import { fallDrops, fallMist, jetDrops, jetFoam } from '../../waterDrops';

const glsl = /* glsl */`
else if ( kind == 30 ) { // The Opus: mirror glass with a fine printed grid that thins out towards the middle of each floor
  vec2 g = vec2( vWall.x / 1.5, vWall.z / 4.05 ), w = max( fwidth( g ) * 1.1, vec2( 1e-4 ) ); vec2 id = floor( g ), room = vec2( floor( id.x / 4.0 ), id.y ); float far = smoothstep( 0.45, 1.3, max( w.x, w.y ) ), joint = max( cover( g.x, 0.035, w.x ), cover( g.y, 0.022, w.y ) );
  float y = fract( g.y ), dot_ = mix( cover( vWall.x / 0.1875, 0.62, max( fwidth( vWall.x / 0.1875 ), 1e-4 ) ), 0.62, far ) * mix( cover( vWall.z / 0.19, 0.6, max( fwidth( vWall.z / 0.19 ), 1e-4 ) ), 0.6, far ), frit = dot_ * mix( smoothstep( 0.30, 0.0, min( y, 1.0 - y ) ), 0.42, far );
  frit = max( frit, 0.8 * mix( step( y, 0.10 ), 0.10, far ) ); vec2 p = vec2( vWall.x - room.x * 6.0, y * 4.05 ); float lit = mix( step( 0.80, h21( room + 5.0 ) ) * 1.1, 0.20, far );
  vec3 day = glaze( p, vec2( 6.0, 4.05 ), room, id, vec3( 0.40, 0.44, 0.47 ), lit, 1.0 - max( joint, frit * 0.65 ), far ), silver = vec3( 0.60, 0.64, 0.66 ); diffuseColor.rgb = mix( mix( day, silver, frit * 0.65 ), silver * 0.32, joint ); fRough = mix( 0.06, 0.34, max( frit, joint ) ); fMetal = 0.55 * frit;
}
else if ( kind == 31 ) { // the melted void: panes of dark blue glass, a small lamp in each corner that takes part in slow waves at night
  vec2 g = vWall.xy / vec2( 2.35, 2.2 ), w = max( fwidth( g ), vec2( 1e-4 ) ); vec2 id = floor( g ), f = fract( g ); float e = max( w.x, w.y ), far = smoothstep( 0.4, 1.2, e ), diag = abs( f.x - f.y ), joint = max( max( cover( g.x + 0.5 * 0.045, 0.045, w.x ), cover( g.y + 0.5 * 0.045, 0.045, w.y ) ), ( 1.0 - smoothstep( 0.02, 0.02 + e, diag ) ) * ( 1.0 - far ) );
  float r = mix( h21( id + step( f.x, f.y ) * 31.0 ), 0.5, far ); fTilt = vec3( r - 0.5, h21( id + 9.0 ) - 0.5, 0.0 ) * 0.05 * ( 1.0 - far ); diffuseColor.rgb = mix( vec3( 0.020, 0.052, 0.115 ) * ( 0.75 + 0.5 * r ), vec3( 0.10, 0.12, 0.14 ), joint ); fGlass = 1.0 - joint; fF0 = vec3( 0.16, 0.26, 0.44 ); fRough = mix( 0.06, 0.4, joint ); fMetal = 0.0;
  vec2 c = abs( f - 0.5 ) - 0.5; float d = length( c ), lamp = mix( ( 1.0 - smoothstep( 0.05, 0.07 + e, d ) ) + 0.22 * exp( -d * 7.0 ), 0.16, far ), wave = 0.5 + 0.5 * sin( vWall.x * 0.07 - vWall.y * 0.10 + uTimeL * 0.55 + 2.0 * sin( vWall.x * 0.03 + uTimeL * 0.21 ) );
  fEmit = mix( vec3( 0.12, 0.34, 1.0 ), vec3( 0.75, 0.86, 1.0 ), wave * wave ) * lamp * ( 0.35 + 1.5 * wave ) + vec3( 0.010, 0.030, 0.09 );
}
else if ( kind == 32 || kind == 33 ) { // 32: The Link, tall floors behind a steel grid. 33: its towers, two panes per bay and a slim floor band
  vec2 s = kind == 32 ? vec2( 1.5, 5.35 ) : vec2( 1.5, 4.0 ); float band = kind == 32 ? 0.10 : 0.17, zz = kind == 32 ? vWall.z - 100.0 : vWall.z; vec2 g = vec2( vWall.x, zz ) / s, w = max( fwidth( g ) * 1.1, vec2( 1e-4 ) ), id = floor( g ), room = vec2( floor( id.x / 3.0 ), id.y ); float far = smoothstep( 0.45, 1.3, max( w.x, w.y ) );
  float solid = 1.0 - ( 1.0 - cover( g.x, 0.05, w.x ) ) * ( 1.0 - cover( g.y, band, w.y ) ), r = h21( room + 13.0 ), lit = kind == 32 ? 1.15 : mix( step( 0.60, r ) * ( 0.5 + r * 0.6 ), 0.28, far );
  vec2 p = vec2( vWall.x - room.x * s.x * 3.0, clamp( ( fract( g.y ) - band ) * s.y, 0.0, s.y ) ); vec3 day = glaze( p, vec2( s.x * 3.0, s.y * ( 1.0 - band ) ), room, id, kind == 32 ? vec3( 0.26, 0.31, 0.34 ) : vec3( 0.30, 0.37, 0.42 ), lit, 1.0 - solid, far ); diffuseColor.rgb = mix( day, diffuseColor.rgb * 0.8, solid ); fRough = mix( 0.06, fRough + 0.2, solid ); fMetal *= solid;
  if ( kind == 32 ) fEmit += vec3( 1.0, 0.66, 0.34 ) * 0.14 * ( 1.0 - solid );
}
else if ( kind == 34 ) { // sand stone in courses, washed with warm light from below
  vec2 g = vec2( vWall.x / 1.6, vWall.z / 0.8 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float row = floor( g.y ), far = smoothstep( 0.5, 1.6, max( w.x, w.y ) ), x = g.x + 0.5 * mod( row, 2.0 ), n = mix( h21( vec2( floor( x ), row ) ), 0.5, far ), j = max( cover( x, 0.012, w.x ), cover( g.y, 0.028, w.y ) );
  diffuseColor.rgb *= ( 0.91 + 0.16 * n ) * ( 1.0 - 0.22 * j ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.66, 0.34 ) * ( 0.10 + 0.42 * exp( -max( vWall.z, 0.0 ) * 0.10 ) );
}
else if ( kind == 35 ) { // pierced screen: eight-pointed stars and crosses, warm light behind it
  vec2 p = vWall.xz / 0.62; float f = max( fwidth( p.x ), fwidth( p.y ) ), far = smoothstep( 0.25, 0.8, f ); vec2 q = abs( fract( p ) - 0.5 ), h = vec2( q.x + q.y, abs( q.x - q.y ) ) * 0.7071; float star = min( max( q.x, q.y ), max( h.x, h.y ) ), bar = abs( star - 0.30 ), hole = mix( smoothstep( 0.05, 0.05 + f, bar ), 0.60, far );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.13, 0.11, 0.09 ), hole ); fRough = mix( fRough, 0.8, hole ); fMetal *= 1.0 - hole; fEmit = vec3( 1.0, 0.68, 0.34 ) * ( 0.07 + 0.34 * hole );
}
else if ( kind == 36 ) { // Coca-Cola Arena: tall pale panels, lines of small lamps between them that run in colour at night
  vec2 g = vec2( vWall.x / 1.55, vWall.y / 7.0 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float far = smoothstep( 0.4, 1.4, w.x ), col = floor( g.x ), n = mix( h21( vec2( col, floor( g.y + h21( vec2( col, 2.0 ) ) ) ) ), 0.5, far ), j = max( cover( g.x, 0.05, w.x ), 0.6 * cover( g.y + h21( vec2( col, 2.0 ) ), 0.012, w.y ) );
  diffuseColor.rgb *= ( 0.88 + 0.20 * n ) * ( 1.0 - 0.55 * j ); fRough += 0.12 * ( n - 0.5 ); float line = mix( cover( g.x / 2.0 + 0.02, 0.06, w.x / 2.0 ), 0.06, far ), t = uTimeL * 0.16, wv = 0.5 + 0.5 * sin( vWall.x * 0.045 + vWall.y * 0.16 - t * 5.0 ), run = 0.35 + 0.65 * wv * wv;
  vec3 hue = 0.55 + 0.45 * cos( 6.2832 * ( vec3( 0.0, 0.36, 0.62 ) + t * 0.35 + vWall.x * 0.0016 ) ); hue = mix( hue, vec3( 1.0, 0.08, 0.06 ), 0.45 ); fEmit = hue * ( 7.0 * line * run + 0.10 * run );
}
else if ( kind == 37 ) { // shops and lobbies: tall panes, display light, a bright strip under the ceiling
  vec2 s = vec2( 4.2, 4.6 ), g = vec2( vWall.x / s.x, vWall.z / s.y ), w = max( fwidth( g ) * 1.1, vec2( 1e-4 ) ), id = floor( g ); float far = smoothstep( 0.45, 1.3, max( w.x, w.y ) ), solid = max( max( cover( g.x + 0.012, 0.024, w.x ), 0.6 * cover( g.x * 2.0, 0.018, w.x * 2.0 ) ), cover( g.y, 0.12, w.y ) ), r = h21( id + 7.0 );
  vec3 day = glaze( vec2( fract( g.x ) * s.x, clamp( ( fract( g.y ) - 0.12 ) * s.y, 0.0, s.y ) ), vec2( s.x, s.y * 0.88 ), id, id, vec3( 0.13, 0.14, 0.14 ), 0.8, 1.0 - solid, far ); vec3 goods = mix( vec3( 0.42, 0.30, 0.18 ), 0.5 + 0.5 * cos( 6.2832 * ( r + vec3( 0.0, 0.33, 0.67 ) ) ), 0.22 ); float y = fract( g.y );
  day += goods * 0.10 * ( 1.0 - far * 0.4 ) * ( 0.5 + h21( floor( vec2( g.x * 9.0, y * 6.0 ) ) + id ) * 0.6 ); diffuseColor.rgb = mix( day, diffuseColor.rgb * 0.7, solid ); fRough = mix( 0.06, 0.4, solid ); fMetal *= solid; fEmit += ( goods * 0.28 + vec3( 0.14, 0.10, 0.06 ) ) * ( 1.0 - solid ) * ( 0.7 + 0.9 * smoothstep( 0.80, 0.95, y ) );
}
else if ( kind == 38 ) { // screens and big pictures: slow fields of colour, lit from behind after dark
  vec2 p = vWall.xz; float cell = floor( p.x / 9.0 ), k = h21( vec2( cell, 4.0 ) ), t = uTimeL * 0.07 + k * 9.0; vec2 q = p * vec2( 0.42, 0.33 ) + vec2( sin( t ), cos( t * 0.8 ) ); float a = sin( q.x + 1.7 * sin( q.y * 0.8 + t ) ), b = sin( q.y * 1.4 + 1.3 * sin( q.x * 1.1 - t ) );
  vec3 c = 0.5 + 0.5 * cos( 6.2832 * ( k + vec3( 0.02, 0.17, 0.38 ) + 0.10 * a + 0.07 * b ) ); c = mix( c, vec3( 0.93, 0.90, 0.84 ), 0.25 + 0.25 * smoothstep( 0.2, 0.3, a * b ) ); float edge = cover( p.x / 9.0, 0.03, max( fwidth( p.x / 9.0 ), 1e-4 ) ); diffuseColor.rgb = mix( c * c * 0.55, vec3( 0.05 ), edge ); fRough = 0.30; fMetal = 0.0; fEmit = c * c * 0.85 * ( 1.0 - edge );
}
else if ( kind == 39 ) { // City Walk: render, brick or timber by the bay, with deep set windows on the upper floors
  float bay = floor( vWall.x / 10.8 ), k = h21( vec2( bay, 3.0 ) ); vec2 g = vec2( vWall.x / 3.6, vWall.z / 4.2 ), w = max( fwidth( g ) * 1.1, vec2( 1e-4 ) ), id = floor( g ), f = fract( g ) * vec2( 3.6, 4.2 ); float far = smoothstep( 0.45, 1.3, max( w.x, w.y ) ), e = max( max( fwidth( vWall.x ), fwidth( vWall.z ) ), 0.01 );
  float row = floor( vWall.z / 0.15 ), br = max( cover( vWall.z / 0.15, 0.14, max( fwidth( vWall.z / 0.15 ), 1e-4 ) ), cover( vWall.x / 0.42 + 0.5 * mod( row, 2.0 ), 0.05, max( fwidth( vWall.x / 0.42 ), 1e-4 ) ) ), sl = cover( vWall.x / 0.22, 0.12, max( fwidth( vWall.x / 0.22 ), 1e-4 ) );
  vec3 base = k < 0.30 ? diffuseColor.rgb * vec3( 0.66, 0.50, 0.42 ) * ( 1.0 - 0.25 * br ) : k < 0.48 ? vec3( 0.30, 0.19, 0.11 ) * ( 1.0 - 0.4 * sl ) : diffuseColor.rgb * ( k < 0.74 ? 1.0 : 0.62 );
  float win = mix( smoothstep( -e, e, 1.02 - abs( f.x - 1.8 ) ) * smoothstep( -e, e, 1.12 - abs( f.y - 2.05 ) ), 0.28, far ); vec3 day = glaze( f - vec2( 0.78, 0.93 ), vec2( 2.04, 2.24 ), id, id, vec3( 0.12, 0.14, 0.15 ), mix( step( 0.35, h21( id + 19.0 ) ) * 1.6, 1.0, far ), win, far );
  diffuseColor.rgb = mix( base, day, win ); fRough = mix( 0.85, 0.06, win ); fMetal = 0.0; fEmit += base * vec3( 1.0, 0.72, 0.42 ) * 0.22 * ( 1.0 - win );
}
`;

// ---------------------------------------------------------------- Dubai Fountain
const NOISE = /* glsl */`float hh(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*7.13);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`;
/** Positions from the map, metres east and north of the row in data/sights/downtown.json: circles x, y, radius; arcs as lines. */
const CIRCLES = [[-126.3, -44.2, 19], [-126.3, -44.2, 12], [-53.3, -18.8, 24], [-53.3, -18.8, 15], [78.1, 61.4, 21], [78.1, 61.4, 13], [21.5, 51.1, 13.5], [133, 40, 13.5]];
const ARCS = [[[-104, -94], [-105, -87], [-106, -80], [-106, -73], [-106, -66], [-105, -59], [-104, -52], [-101, -43], [-97, -36], [-93, -28], [-86, -17], [-77, -8], [-69, 0], [-57, 9], [-49, 14], [-34, 20], [-14, 26], [2, 29], [19, 32], [30, 34], [42, 34], [51, 35], [61, 35], [78, 34], [94, 31], [112, 27], [125, 23], [132, 22]],
  [[29, 97], [27, 92], [26, 85], [26, 80], [26, 73], [29, 67], [33, 60], [38, 55], [43, 51], [48, 47], [53, 44], [60, 41], [69, 39], [77, 38], [79, 38], [85, 38], [88, 38], [95, 38], [101, 40], [106, 42], [111, 44], [117, 46], [123, 49]]];
/** What one figure does with a group of nozzles: height in metres, lean outwards and along the line, wave in space and time. */
interface Move { h: number; out: number; side: number; wave: number; speed: number; dip: number }
const mv = (h: number, out = 0, side = 0, wave = 0, speed = 0, dip = 0): Move => ({ h, out, side, wave, speed, dip });
/** The show: seconds and one move for the outer circles, the inner circles, the arcs and the tall jets. Own choreography, 150 s, then a pause. */
const SHOW: [number, Move, Move, Move, Move][] = [
  [0, mv(0), mv(0), mv(0), mv(0)], [4, mv(9, .25), mv(14), mv(0), mv(0)], [16, mv(16, .45, 0, 3, 1.1, .4), mv(24, -.12), mv(12, 0, .2, .08, 1.2, .5), mv(0)], [30, mv(22, -.5), mv(34, .1, .2), mv(24, 0, .55, .05, 1.5, .2), mv(0)], [44, mv(18, .7, .3, 6, 1.6, .4), mv(30, 0, 0, 2, 2, .5), mv(38, .1, 0, .06, 2, .7), mv(0)],
  [58, mv(38, .06, .4, 0, 0), mv(52), mv(30, 0, -.6, .04, 1.4), mv(70)], [70, mv(26, -.62, 0, 4, 2.2, .3), mv(40, .3), mv(48, 0, .12, .12, 2.6, .8), mv(0)], [84, mv(14, .95), mv(22, .8), mv(18, 0, .8, .03, 1), mv(0)], [96, mv(34, 0, .75, 0, 0), mv(56, 0, -.2), mv(44, .18, 0, .05, 2.4, .6), mv(90)],
  [110, mv(46, .05, 0, 8, 2.8, .5), mv(60), mv(58, 0, .1, .035, 1.8, .35), mv(110)], [124, mv(56), mv(74), mv(70, 0, 0, .02, 1.2, .2), mv(138)], [138, mv(62), mv(80), mv(74), mv(140)], [144, mv(8), mv(10), mv(6), mv(0)], [150, mv(0), mv(0), mv(0), mv(0)]];
const CYCLE = 230;

/** The height H of a jet now and how far it leans. The ribbons, the drops and the foam all follow it. */
const PATH = /* glsl */`uniform vec4 uA[4];uniform vec2 uB[4];uniform float uT;
void jetPath(int k,vec4 jet,out float H,out vec2 lean){vec4 A=uA[k];vec2 B=uB[k];float ph=jet.z,wob=B.x>0.?sin(ph*B.x-uT*B.y):1.;
 H=A.x*(1.-A.w+A.w*(.5+.5*sin(ph*max(B.x,.05)*(k==2?1.:3.)-uT*B.y*1.3)))*(.93+.07*sin(ph*5.1+uT*3.));vec2 o=jet.xy;lean=o*A.y+vec2(-o.y,o.x)*A.z*wob;}`;

function fountain(root: THREE.Object3D, tier: Tier['name'] = 'medium') {
  const jets: number[][] = [], pos: number[] = [], jet: number[] = [], kind: number[] = [], idx: number[] = []; const SEG = 9; let n = 0;
  const add = (x: number, y: number, ox: number, oy: number, phase: number, group: number, w: number) => {
    // a ribbon that turns to the camera in the shader. pos: foot and place along the jet, jet: outward direction, phase, side of the ribbon
    jets.push([x, y, ox, oy, phase, group]); const b = n; for (let i = 0; i <= SEG; i++) for (const s of [-1, 1]) { pos.push(x, i / SEG, -y); jet.push(ox, -oy, phase, s); kind.push(group, w); n++; } for (let i = 0; i < SEG; i++) { const a = b + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  };
  CIRCLES.forEach(([x, y, r], c) => { const k = Math.round(2 * Math.PI * r / 2.6), inner = c === 1 || c === 3 || c === 5; for (let i = 0; i < k; i++) { const a = i / k * 2 * Math.PI; add(x + r * Math.cos(a), y + r * Math.sin(a), Math.cos(a), Math.sin(a), a, inner ? 1 : 0, inner ? .55 : .5); } if (!(c & 1)) for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * Math.PI; add(x + r * .28 * Math.cos(a), y + r * .28 * Math.sin(a), Math.cos(a), Math.sin(a), a, 3, 1.1); } });
  for (const A of ARCS) { let run = 0, next = 0; for (let i = 0; i + 1 < A.length; i++) { const [x0, y0] = A[i], [x1, y1] = A[i + 1], l = Math.hypot(x1 - x0, y1 - y0), tx = (x1 - x0) / l, ty = (y1 - y0) / l; while (next < run + l) { const s = next - run; add(x0 + tx * s, y0 + ty * s, ty, -tx, next, 2, .55); next += 2.5; } run += l; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aJet', new THREE.Float32BufferAttribute(jet, 4)); g.setAttribute('aKind2', new THREE.Float32BufferAttribute(kind, 2)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 60, 0), 240);
  const cur = [0, 1, 2, 3].map(() => ({ a: new THREE.Vector4(), b: new THREE.Vector2() }));
  const u = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uA: { value: cur.map(c => c.a) }, uB: { value: cur.map(c => c.b) }, uT: { value: 0 }, uNight: { value: 0 }, uSun: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, vertexShader: /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 aJet;attribute vec2 aKind2;varying vec4 vJ;varying float vH;${PATH}
void main(){float t=position.y,ph=aJet.z,H;vec2 lean;jetPath(int(aKind2.x+.5),aJet,H,lean);
 // up to the top and, for leaning jets, down the other side
 float L=length(lean),end=mix(.96,1.86,smoothstep(.18,.55,L)),q=t*end,y=H*q*(2.-q);vec2 d=lean*H*q*1.05;vec3 P=vec3(position.x+d.x,.35+max(y,0.),position.z+d.y);
 vec3 T=normalize(vec3(lean.x*1.05,2.-2.*q+.02,lean.y*1.05));vec4 mvP=modelViewMatrix*vec4(P,1.);vec3 vt=normalize((modelViewMatrix*vec4(T,0.)).xyz),sd=normalize(cross(vt,normalize(mvP.xyz))+vec3(1e-4,0.,0.));
 float wd=aKind2.y*(.55+2.6*t*t+H*.012*t)*(1.+.004*-mvP.z)*step(.5,H);mvP.xyz+=sd*aJet.w*wd;vec4 mvPosition=mvP;gl_Position=projectionMatrix*mvP;vJ=vec4(aJet.w,t,ph,H);vH=P.y;
 #include <logdepthbuf_vertex>
 #include <fog_vertex>
}`, fragmentShader: /* glsl */`
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uT,uNight,uSun;varying vec4 vJ;varying float vH;${NOISE}
void main(){
 #include <logdepthbuf_fragment>
 float t=vJ.y,H=vJ.w,x=abs(vJ.x),run=t*H-uT*mix(26.,9.,t);float n=vn(vec2(vJ.x*3.4+vJ.z*7.,run*.13)),n2=vn(vec2(vJ.x*8.+vJ.z*13.,run*.34));float core=exp(-x*x*mix(5.,2.4,t)),edge=1.-smoothstep(.55,1.,x);
 float a=edge*core*(mix(.95,.10,t)+.12)*mix(1.,.25+1.15*n*n2*1.6,smoothstep(.08,.75,t))*(1.-smoothstep(.82,1.,t))*smoothstep(.5,3.,H);if(a<.012)discard;
 vec3 day=vec3(.86,.92,.96)*(.28+.95*uSun),lamp=mix(vec3(1.,.80,.52),vec3(1.,.96,.90),smoothstep(0.,.6,t))*(.80*exp(-vH*.030)+.13);vec3 c=mix(day,lamp,uNight);gl_FragColor=vec4(c,a*mix(.86,.62,uNight));
 #include <fog_fragment>
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
  const water = new THREE.Mesh(g, m); water.renderOrder = 4;
  // mist and foam: soft round sprites over the circles and along the arcs, one draw call
  const spots: number[][] = CIRCLES.filter((_, i) => !(i & 1) || i > 5).map(([x, y, r]) => [x, y, r * 1.5]); for (const A of ARCS) for (let i = 1; i < A.length; i += 2) spots.push([A[i][0], A[i][1], 9]);
  const mp: number[] = [], mq: number[] = [], mi: number[] = []; spots.forEach(([x, y, r], i) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { mp.push(x, 0, -y); mq.push(a, b, r, i); } mi.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.setAttribute('aQ', new THREE.Float32BufferAttribute(mq, 4)); mg.setIndex(mi); mg.boundingSphere = g.boundingSphere;
  const mm = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: true, vertexShader: /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 aQ;uniform vec4 uA[4];uniform float uT;varying vec4 vQ;varying float vP;
void main(){float H=max(uA[0].x*.6,uA[2].x*.5);vP=smoothstep(2.,40.,H);float r=aQ.z*(1.+.25*vP);vec4 mvPosition=modelViewMatrix*vec4(position+vec3(0.,.4+r*.22,0.),1.);mvPosition.xy+=aQ.xy*vec2(r,r*(.3+.45*vP));gl_Position=projectionMatrix*mvPosition;vQ=aQ;
 #include <logdepthbuf_vertex>
 #include <fog_vertex>
}`, fragmentShader: /* glsl */`
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uT,uNight,uSun;varying vec4 vQ;varying float vP;${NOISE}
void main(){
 #include <logdepthbuf_fragment>
 float d=length(vQ.xy),n=vn(vQ.xy*2.6+vec2(uT*.25,-uT*.5)+vQ.w*3.7)*.6+vn(vQ.xy*6.-uT*.4)*.4,a=(1.-smoothstep(.1,1.,d))*n*vP*.42;if(a<.006)discard;gl_FragColor=vec4(mix(vec3(.85,.91,.95)*(.3+.85*uSun),vec3(1.,.84,.62)*(.75-.45*vQ.y),uNight),a);
 #include <fog_fragment>
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
  const mist = new THREE.Mesh(mg, mm); mist.renderOrder = 3; const all = [water, mist, jetDrops(jets, PATH, u, tier), jetFoam(jets, PATH, u, NOISE)]; for (const o of all) { o.visible = false; root.add(o); }
  return (t: number, night: number) => {
    const sun = env.uSunDir.value.y, on = night > .02 || sun < .42, c = (t + 45) % CYCLE; const run = on && c < 150; for (const o of all) o.visible = run; if (!run) return;
    let i = 0; while (i < SHOW.length - 2 && SHOW[i + 1][0] <= c) i++; const A = SHOW[i], B = SHOW[i + 1]; let k = Math.min(1, (c - A[0]) / Math.min(5, B[0] - A[0])); k = k * k * (3 - 2 * k);
    // A holds until the next figure starts, so ease from the one before
    const P = SHOW[Math.max(0, i - 1)]; for (let q = 0; q < 4; q++) { const a = P[q + 1] as Move, b = A[q + 1] as Move, L = (x: number, y: number) => x + (y - x) * k; cur[q].a.set(L(a.h, b.h), L(a.out, b.out), L(a.side, b.side), L(a.dip, b.dip)); cur[q].b.set(b.wave, b.speed); }
    u.uT.value = t; u.uNight.value = night; u.uSun.value = Math.min(1, Math.max(0, sun * 1.6 + .15)) * (1 - night);
  };
}

/** A sheet of falling water: `w` metres wide, from `top` to the water at 0, `out` metres in front of the row's line (left of it). */
function fall(root: THREE.Object3D, w: number, top: number, out: number, tier: Tier['name'] = 'medium') {
  const g = new THREE.PlaneGeometry(1, 1, 24, 10), u = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: { value: 0 }, uNight: { value: 0 }, uSun: { value: 0 }, uS: { value: new THREE.Vector3(w, top, out) } };
  const V = (body: string) => `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
uniform vec3 uS;uniform float uT;varying vec2 vP;varying float vD;void main(){float x=position.x*uS.x,d=.5-position.y;vec3 P;${body}
vP=vec2(x,d*uS.y);vD=d;vec4 mvPosition=modelViewMatrix*vec4(P,1.);gl_Position=projectionMatrix*mvPosition;
 #include <logdepthbuf_vertex>
 #include <fog_vertex>
}`, F = (body: string) => `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uT,uNight,uSun;uniform vec3 uS;varying vec2 vP;varying float vD;${NOISE}
void main(){
 #include <logdepthbuf_fragment>
 ${body}
 #include <fog_fragment>
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`, mk = (v: string, f: string, order: number) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, vertexShader: V(v), fragmentShader: F(f) })); m.frustumCulled = false; m.renderOrder = order; root.add(m); return m; };
  const LIGHT = 'vec3 hue=mix(vec3(.20,.42,1.),vec3(.80,.90,1.),.5+.5*sin(vP.x*.05+uT*.3));';
  const a = mk('P=vec3(x,uS.y*(1.-d*d)-d*.05,-(uS.z+1.9*d));', /* glsl */`float s=vP.y-uT*5.5*(1.+.5*vD),n=vn(vec2(vP.x*2.6,s*.5)),n2=vn(vec2(vP.x*9.,s*1.1)),n3=vn(vec2(vP.x*.55,uT*.3)),edge=smoothstep(.5,.49,abs(vP.x/uS.x));float al=edge*(mix(.80,.42,vD)+.35*n3-.2)*mix(.8,.35+.95*n*.6+.75*n2*.5,smoothstep(0.,.35,vD));${LIGHT}
 vec3 c=mix(vec3(.80,.88,.91)*(.30+.80*uSun)*(.72+.4*n2),hue*(.35+.9*exp(-(1.-vD)*uS.y*.35)+.3*n2),uNight);gl_FragColor=vec4(c,clamp(al,0.,.94));`, 4);
  const b = mk('P=vec3(x*1.02,.12,-(uS.z+.4+6.5*d));', /* glsl */`float n=vn(vec2(vP.x*.9,vD*9.-uT*1.4)),n2=vn(vec2(vP.x*3.1,vD*22.-uT*2.2)),al=smoothstep(1.,.15,vD)*smoothstep(0.,.08,vD)*smoothstep(.35,.95,n*.65+n2*.55+(1.-vD)*.32);/* rings that run out from the places where the water strikes */vec2 g=vec2(vP.x*.62,vD*4.-uT*.12),id=floor(g),f=fract(g)-.5;float h=hh(id+3.),q=fract(uT*(.35+.3*h)+h*7.);f-=(vec2(h,hh(id+9.))-.5)*.35;al=max(al,smoothstep(.055,.0,abs(length(f*vec2(1.,.95))-q*.42))*(1.-q)*.55*smoothstep(1.,.5,vD));${LIGHT}gl_FragColor=vec4(mix(vec3(.86,.93,.95)*(.3+.8*uSun),hue*(.5+1.1*exp(-vD*5.)),uNight),al*.85);`, 3);
  const c = mk('P=vec3(x*1.04,.1+3.4*(1.-d)*1.,-(uS.z+2.6));', /* glsl */`float n=vn(vec2(vP.x*.35+uT*.12,vD*2.+uT*.35))*.6+vn(vec2(vP.x*1.1-uT*.2,vD*4.+uT*.7))*.4,al=vD*vD*n*.55*smoothstep(.52,.44,abs(vP.x/uS.x/1.04));${LIGHT}gl_FragColor=vec4(mix(vec3(.88,.93,.95)*(.3+.8*uSun),hue*.7,uNight),al);`, 5);
  void a; void b; void c; root.add(fallDrops(w, top, out, u, LIGHT, tier), fallMist(w, out, u, LIGHT, NOISE, tier));
  return (t: number, night: number) => { u.uT.value = t; u.uNight.value = night; u.uSun.value = Math.min(1, Math.max(0, env.uSunDir.value.y * 1.5 + .15)) * (1 - night); };
}

/** The flag of the UAE, `w` by `h` metres, on a pole at x, z. The wind comes from the north west. */
function flag(root: THREE.Object3D, x: number, y: number, z: number, w: number, h: number) {
  const g = new THREE.PlaneGeometry(w, h, 40, 12); g.translate(w / 2, 0, 0); const uT = { value: 0 }, m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, side: THREE.DoubleSide });
  const D = 'float u=uv.x,q=6.2832*(u*1.55-uT*.42)+uv.y*1.1,q2=6.2832*(u*3.3-uT*.71)-uv.y*2.3,A=W*.075*smoothstep(0.,.35,u)*(.6+.4*u);';
  m.onBeforeCompile = s => {
    s.uniforms.uT = uT; s.vertexShader = `#define W ${w.toFixed(1)}\nuniform float uT;varying vec2 vF;\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${D}objectNormal=normalize(vec3(-(A*cos(q)*9.74+A*.35*cos(q2)*20.7)/W,.18*sin(q),1.));`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=uv;transformed.z+=A*(sin(q)+.35*sin(q2));transformed.x-=W*.05*u*u;transformed.y-=W*.09*u*u+W*.012*sin(q+1.)*u;');
    s.fragmentShader = 'varying vec2 vF;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=vF.x<.25?vec3(.62,.012,.02):vF.y>.6667?vec3(.0,.16,.045):vF.y>.3333?vec3(.80):vec3(.012);diffuseColor.rgb*=.93+.07*step(.5,fract(vF.y*18.));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*uN*.35;').replace('void main() {', 'uniform float uN;\nvoid main() {'); s.uniforms.uN = uN;
  };
  const uN = { value: 0 }, o = new THREE.Mesh(g, m); o.name = 'flag'; o.position.set(x, y - h / 2, z); o.rotation.y = -Math.PI / 4; o.frustumCulled = false; root.add(o);
  return (t: number, night: number) => { uT.value = t; uN.value = night; };
}

const group: SightGroup = {
  glsl,
  extra(id, root, tier) {
    if (id === 'dubai_fountain') return fountain(root, tier);
    if (id === 'canal_waterfall') return fall(root, 80, 8.95, 1.15, tier);
    if (id === 'union_house') return flag(root, -22.2 + .4, 121.4, -26.8 + .4, 40, 20);
  },
};
export default group;
