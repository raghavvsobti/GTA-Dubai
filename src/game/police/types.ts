/** What the brain of the police (heat.ts and friends) shows to picture, sound and map. One mutable object, read each picture. */
export type HeatState = 'none' | 'called' | 'chase' | 'search' | 'caught' | 'lost';
export type UnitKind = 'saloon' | 'suv' | 'fast' | 'heli' | 'officer';
export interface PoliceUnit {
  /** stays the same while the unit is out, never used twice in one chase */
  id: number; kind: UnitKind;
  /** middle of the car on the ground, metres of the game map, z is height. A helicopter: its own height. An officer: feet */
  x: number; y: number; z: number;
  /** heading in the convention of the car of the player: 0 is east, a quarter turn is north */
  h: number;
  /** m/s along h, below 0 in reverse */
  v: number;
  /** front wheels in rad, left is above 0 */
  steer: number;
  /** has you in view at this moment */
  sees: boolean; siren: boolean;
  /** 0 new to 1 wreck */
  damage: number;
}
export interface RoadBlock { x: number; y: number;
  /** heading of the road that is closed */
  h: number;
  /** whole width that is closed, in metres */
  w: number;
  /** middle of the gap, metres from the middle of the block, left of h is above 0. The gap is GAP_W wide */
  gap: number;
}
export const GAP_W = 4.2;
export interface PoliceView {
  level: 0 | 1 | 2 | 3 | 4 | 5; state: HeatState;
  /** 0..1 of the cool down, 1 is free */
  cool: number;
  zone: { x: number; y: number; r: number } | null;
  units: readonly PoliceUnit[]; blocks: readonly RoadBlock[];
  /** seconds and metres of this chase, best chase of the profile in seconds */
  chase: { t: number; m: number; best: number };
  /** AED of the last time you were caught */
  fine: number;
  /** key of the reason for the heat (Why) or '' */
  why: string;
}
/** Keys of `why`. Texts belong to the screen */
export type Why = '' | 'red' | 'wrongway' | 'speed' | 'crash' | 'pavement' | 'person' | 'rammed' | 'police' | 'block' | 'long';
export type PoliceSetting = 'on' | 'calm' | 'off';
export const emptyPolice = (): PoliceView => ({ level: 0, state: 'none', cool: 0, zone: null, units: [], blocks: [], chase: { t: 0, m: 0, best: 0 }, fine: 0, why: '' });
