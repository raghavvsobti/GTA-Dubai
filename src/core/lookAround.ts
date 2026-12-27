/** The free hand of the driver: look round, up at the towers and down, and zoom from a close view to the whole district. No renderer in here. */
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), PI = Math.PI;
export type LookView = 'behind' | 'seat' | 'top';
interface Limits { near: number; far: number; /** radians to each side */ side: number; up: number; down: number }
export const LIMITS: Record<LookView, Limits> = {
  behind: { near: .12, far: 60, side: Infinity, up: 1.35, down: 1.2 }, seat: { near: .12, far: 1, side: 2.7, up: 1.35, down: .6 }, top: { near: .3, far: 20, side: 0, up: 0, down: 0 },
};
/** Under this share of the usual distance the camera stops and the lens goes on. */
export const LENS = .62;
/** Seconds after the last touch before the view goes back, and only while the car moves. */
const REST = 4, ROLLS = 2;

export class LookAround {
  /** radians to the left, radians up, share of the usual distance */ side = 0; up = 0; zoom = 1; view: LookView = 'behind'; private sideT = 0; private upT = 0; private zoomT = 1; private rest = 0;
  get active() { return this.rest > 0 || Math.abs(this.sideT) > .01 || Math.abs(this.upT) > .01; }
  /** px: movement of the finger in CSS pixels. steps: positive = closer. */
  drag(dx: number, dy: number, steps = 0) {
    const l = LIMITS[this.view], fine = Math.min(1, this.zoomT / LENS); this.sideT = clamp(this.sideT - dx * .0062 * fine, -l.side, l.side); this.upT = clamp(this.upT - dy * .0055 * fine, -l.down, l.up); this.zoomT = clamp(this.zoomT * Math.pow(.86, steps), l.near, l.far); this.rest = REST;
  }
  /** Another camera, or the car stands somewhere else. The distance stays, the direction starts anew. */
  front(view = this.view) { this.view = view; this.side = this.sideT = this.up = this.upT = 0; this.rest = 0; const l = LIMITS[view]; this.zoomT = clamp(this.zoomT, view === 'behind' ? LENS : l.near, l.far); if (view === 'seat') this.zoomT = 1; this.zoom = this.zoomT; }
  /** v: speed of the car, m/s. Standing still you look as long as you like. */
  step(dt: number, v: number) {
    if (this.rest > 0) this.rest -= dt; else if (v > ROLLS) { const k = 1 - Math.exp(-dt * 2.2), full = 2 * PI, near = Math.round(this.sideT / full) * full; /* the short way round */ this.side -= near; this.sideT -= near; this.sideT -= this.sideT * k; this.upT -= this.upT * k; const min = this.view === 'behind' ? LENS : 1; if (this.view !== 'top' && this.zoomT < min) this.zoomT += (min - this.zoomT) * k; }
    const k = 1 - Math.exp(-dt * 10); this.side += (this.sideT - this.side) * k; this.up += (this.upT - this.up) * k; this.zoom *= Math.pow(this.zoomT / this.zoom, k);
  }
  /** Share of the usual opening of the lens. */
  get lens() { return Math.min(1, this.zoom / (this.view === 'behind' ? LENS : 1)); }
  /** Share of the usual distance. */
  get far() { return this.view === 'seat' ? 1 : Math.max(LENS, this.zoom); }
  /** Radians the camera behind the car stands over its usual place: far away it looks down on the city, so no house stands before the car. */
  get rise() { const k = clamp((Math.log(this.far) - Math.log(1.6)) / (Math.log(16) - Math.log(1.6)), 0, 1), own = Math.max(0, -this.up); return Math.min(1.45, own + k * k * (3 - 2 * k) * .95 * Math.max(0, 1 - own / 1.45)); }
  /** Radians the camera itself turns up: when it is as low as it goes, it lifts its head. Seen from the seat it is the whole angle. */
  get head() { return this.view === 'seat' ? this.up : Math.max(0, this.up - LOW); }
  /** Radians the camera goes under its usual place, before it lifts its head. */
  get dip() { return clamp(this.up, 0, LOW); }
}
/** How far the camera behind the car goes down. */
export const LOW = .24;
