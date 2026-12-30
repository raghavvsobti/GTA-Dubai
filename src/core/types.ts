/** Shared simulation contracts. Pure data: no DOM, no renderer. */

export const enum EF { ONEWAY = 1, LINK = 2, BRIDGE = 4, TUNNEL = 8, ROUNDABOUT = 16, PRIVATE = 32, TOLL = 64, UNPAVED = 128, COVERED = 256, /** race track: drawn and open to drive, but no public road. Comes with PRIVATE and CLOSED. Its speed limit means nothing */ RACEWAY = 512, MAIN = 1 << 14, CLOSED = 1 << 15 }
/** Confidence bits. A set bit means the value is inferred, not mapped. */
export const enum CF { LANES = 1, SPEED = 2, WIDTH = 4, TURN = 8, ELEV = 16 }
export const enum Cls { MOTORWAY, TRUNK, PRIMARY, SECONDARY, TERTIARY, RESIDENTIAL, LIVING, UNCLASSIFIED, SERVICE, TRACK }
export type Dir = 1 | -1;

/** One road piece between two nodes. Coordinates are world metres (east, north). */
export interface Edge {
  id: number; a: number; b: number; cls: Cls; flags: number;
  /** lanes in the a→b direction, lanes in the b→a direction */
  lf: number; lb: number; lw: number; speed: number; name: number; cf: number; lev: number;
  x: Float64Array; y: Float64Array;
  /** height above terrain at each vertex */
  o: Float32Array;
  /** cumulative length at each vertex */
  s: Float32Array; len: number;
  /** paved half width including shoulders */
  hw: number;
  /** where the lane count changes: extra paving on the right at the a end, over how many metres, and the same for the b end. src/core/tapers.ts */ grow?: [number, number, number, number];
  /** lane arrows, left to right in the travel direction. null when unmapped */
  turnF: string[][] | null; turnB: string[][] | null;
  /** distance from each end where lane paint stops, metres */
  trimA: number; trimB: number;
  src: string; date: string; tile: string;
}

export interface SignalApproach { edge: number; dir: Dir; s: number; phase: number }
export interface SignalController { id: number; x: number; y: number; r: number; phases: number; ap: SignalApproach[] }
export interface SignBoard { from: number; to: number; node: number; labels: string[]; kinds: string[]; exit: string }
/** a sign from a reviewed correction. heading is the travel direction of the drivers who read it */ export interface RoadPost { x: number; y: number; heading: number; kind: string; text: string; edge: number }
/** dir is the travel direction that has to stop */
export interface StopPoint { edge: number; s: number; kind: 'stop' | 'give_way'; dir: Dir }
export interface Crossing { edge: number; s: number; kind: string }
export interface PointObj { x: number; y: number; h: number; o: number; k: number }
export interface Building { /** a tower that people know, see core/towers */ shape?: import('./towers').Shape; h: number; mh: number; kind: number; flags: number; seed: number; rings: Float32Array[]; minx: number; miny: number; maxx: number; maxy: number; /** facade colour from the map, 4 bit each for red, green, blue */ paint?: number; /** roads that run through, see passages.ts */ gate?: import('./passages').Gate; /** posts of an open roof: x, y, x, y in the tile */ posts?: number[] }
export interface BuildingPart { /** colours of a known tower, see core/towers */ paint?: number; seed?: number; ribs?: [number, number]; h: number; mh: number; kind: number; roof: number; rh: number; rings: Float32Array[]; gate?: import('./passages').Gate }

/** Heights on a fine grid: (n + 1) points along one side of the tile. rough: 1 for each cell of the coarse grid (side cells along one side) where the fine ground differs from the coarse one. split: 1 where it needs the fine grid, see DuneTile. */
export interface Fine { n: number; h: Float32Array; side: number; rough: Uint8Array; split: Uint8Array }

export interface Tile {
  key: string; tx: number; ty: number; ox: number; oy: number; /** stands in until the file of this piece is here: roads only, see core/plain */ plain?: boolean;
  /** height grid: hn vertices per side plus hm margin cells, so roads that leave the tile still drape */
  hn: number; hm: number; h: Float32Array;
  /** only in the dune field near Al Lahbab: the ground with its estimated dunes. Where it is set, it is the ground of the tile. See core/dunes */ fine?: Fine | null;
  edges: Edge[]; buildings: Building[]; parts: BuildingPart[];
  /** polygons are local metres relative to ox, oy: [outer, ...holes] */
  fillets: Float32Array[][]; sidewalks: Float32Array[][]; medians: Float32Array[][];
  ground: { k: number; rings: Float32Array[] }[]; water: { z: number; rings: Float32Array[] }[];
  skip: Uint8Array | null; patch: Float32Array[][];
  lamps: PointObj[]; palms: PointObj[]; bus: PointObj[];
  signals: SignalController[]; signs: SignBoard[]; posts?: RoadPost[]; stops: StopPoint[]; crossings: Crossing[];
  rails: { k: number; line: Float32Array }[];
  /** parked cars, plants and street furniture, laid out by src/render/streetLayout.ts */ street?: import('./parked').Street;
  /** garden walls, columns and planters that the picture of this tile shows, see gardens.ts */ fences?: Float32Array;
  /** real shops of this tile, only while the worker builds it */ fronts?: import('./fronts').Fronts; /** what the streets need of them afterwards: the middle of each real shop front, x, y and room behind the glass, see shopsIn() in fronts.ts */ doors?: Float32Array; /** paving laid before shops, see forecourt.ts: for each edge of the outline 1 where it needs a kerb. Only in the tile worker. */ strips?: Map<ArrayLike<number>, Uint8Array>;
  /** the sidewalks once more in flat arrays: only these leave the tile worker, `sidewalks` is empty in the game */ pave?: import('./pavement').Pavement;
}

export interface Pose { x: number; y: number; z: number; heading: number }
/** Where a car sits on the lane network. */
export interface LanePos {
  edge: Edge; dir: Dir;
  /** metres travelled along the edge in the travel direction */
  s: number;
  /** lateral offset from the edge centreline, right of travel is positive */
  lat: number;
  /** 0 = leftmost lane in the travel direction, -1 = shoulder or median */
  lane: number; lanes: number;
  /** signed offset from the lane centre */
  laneOff: number;
  /** heading error against the lane, radians */
  dh: number;
}
