/** Photo studio for the car pictures of the garage, driven by tools/carPhotos.mjs. Not part of the game bundle. */
import * as THREE from 'three';
import { PAINTS } from '../../ui/paints';
import type { CarModel } from './assemble';
import { loadCar } from './load';

/** Size of the files. The picture is drawn with twice the lines. */
const W = 400, H = 250;
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(W * 2, H * 2); r.setPixelRatio(1); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .94; r.shadowMap.enabled = true; r.shadowMap.type = THREE.VSMShadowMap; document.body.append(r.domElement);
// The room that the paint mirrors: dark walls, a long soft light above, one at each side, a light floor.
const room = new THREE.Scene(), box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); room.add(m); };
box(30, 14, 30, 0, 6, 0, '#39474d', .8); box(29, .1, 29, 0, -.9, 0, '#8d9698', .7); box(9, .1, 3.2, 0, 8, 1, '#fff6e6', 13); box(9, .1, 1.1, -1, 7, 6, '#ffffff', 9); box(.1, 3, 9, -13, 4, 3, '#fff2dc', 9); box(12, 2.2, .1, -2, 3.6, 14, '#eaf4ff', 6); box(.1, 4, 6, 13, 4, -2, '#dcebff', 5);
const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(r).fromScene(room, .015, .1, 100).texture;
const sun = new THREE.DirectionalLight('#fff1da', 1.7); sun.position.set(2, 12, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 9; sun.shadow.blurSamples = 20; sun.shadow.bias = -.0004; Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 24 }); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .34 })); ground.receiveShadow = true; scene.add(ground);
const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d')!, f = g.createRadialGradient(128, 128, 30, 128, 128, 128); f.addColorStop(0, 'rgba(2,10,13,.85)'); f.addColorStop(.62, 'rgba(2,10,13,.6)'); f.addColorStop(1, 'rgba(2,10,13,0)'); g.fillStyle = f; g.fillRect(0, 0, 256, 256);
const under = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); under.position.y = .004; scene.add(under);
const cam = new THREE.PerspectiveCamera(17, W / H, .1, 80); let car: CarModel | null = null;
const bring = async (id: string, paint: number) => { if (car) scene.remove(car.root); car = await loadCar(id, PAINTS[paint]); return car; };
const shoot = async (id: string, paint: number) => {
  r.setSize(W * 2, H * 2); cam.fov = 17; cam.aspect = W / H; cam.updateProjectionMatrix(); const m = await bring(id, paint); m.root.rotation.y = 0; scene.add(m.root); for (const w of [0, 1]) m.wheels[w].rotation.y = .34;
  for (const l of m.lights.head) { const q = l.material as THREE.MeshStandardMaterial; q.emissiveIntensity = Math.max(1.4, q.emissiveIntensity ?? 0); } m.root.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(m.root), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); under.position.x = c.x; under.position.z = c.z; under.scale.set(s.x * 1.16, 1, s.z * 1.3);
  // Seen from the front left corner, a little above the bonnet. The nearest distance with the whole car in the picture.
  const dir = new THREE.Vector3(.74, .235, .67).normalize(), v = new THREE.Vector3(); let shift = [0, 0]; for (let d = 6; d < 40; d += .15) {
    cam.clearViewOffset(); cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    m.root.traverse(o => { const p = (o as THREE.Mesh).geometry?.attributes.position as THREE.BufferAttribute | undefined; if (!p) return; for (let i = 0; i < p.count; i += 5) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } });
    if (x1 - x0 < 1.84 && y1 - y0 < 1.6) { shift = [(x0 + x1) / 2, (y0 + y1) / 2 + .03]; break; } }
  cam.setViewOffset(W, H, shift[0] * W / 2, -shift[1] * H / 2, W, H); r.render(scene, cam); r.render(scene, cam); return r.domElement.toDataURL('image/png');
};
/** From the side, the front to the right, from far away. Every car in one scale: SPAN metres fill the width, the wheels stand on one line. */
const SPAN = 6.2, SW = 360, SH = 130;
const side = async (id: string, paint: number) => {
  r.setSize(SW * 2, SH * 2); const m = await bring(id, paint); m.root.rotation.y = 0; m.wheels.forEach(w => { w.rotation.y = 0; }); scene.add(m.root); m.root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m.root), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); under.position.x = c.x; under.position.z = c.z; under.scale.set(s.x * 1.1, 1, s.z * 1.2);
  const h = SPAN * SH / SW, far = 60; cam.clearViewOffset(); cam.aspect = SW / SH; cam.fov = 2 * Math.atan(h / 2 / far) * 180 / Math.PI; cam.updateProjectionMatrix(); cam.position.set(c.x, h / 2 - .12 + 2.2, c.z + far); cam.lookAt(c.x, h / 2 - .12, c.z); r.render(scene, cam); r.render(scene, cam); return r.domElement.toDataURL('image/png');
};
Object.assign(window, { shoot, side, paints: PAINTS.length, ready: true });
