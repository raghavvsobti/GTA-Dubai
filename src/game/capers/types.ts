/** Capers: short, funny missions with one idea each. What a caper is, and the plain things that the drawing and the screen read. */
import type { Weather } from '../api';
import type { Run } from './run';

/** English, Arabic, Hindi. The three say the same thing, not the same words. */
export type T3 = readonly [en: string, ar: string, hi: string];
export interface Voice { name: T3; /** colour of the badge */ hue: string; /** Hz of the mumble on the phone */ pitch: number }
export interface Place { x: number; y: number; h: number }
/** A caper is a script: each frame resumes it, so it reads from top to bottom. */
export type Play = Generator<void, void, void>;

export interface Def {
  id: string; name: T3; /** one line that makes you want it */ hook: T3; /** what to do, five words or so */ rule: T3; bonus: T3;
  /** where its marker stands in the open city, and where it is */ at: Place & { place: T3 };
  /** its sign in the street, when it plays far from any road */ sign?: { x: number; y: number };
  car: string; colour?: string; /** cars that it lends on the way: they are loaded before it starts */ lends?: readonly (readonly [car: string, colour: string])[]; hour: number; weather?: Weather; /** no other cars around */ empty?: boolean; mins: number;
  /** AED for three stars, the first time */ pay: number; item: { id: string; name: T3 };
  play(r: Run): Play;
}
export type PropKind = 'car' | 'man' | string;
/** A thing of a caper in the world. The script moves it, the drawing follows. */
export interface Prop {
  id: number; kind: PropKind; x: number; y: number; /** null = on the ground */ z: number | null; h: number; pitch: number; roll: number; s: number; on: boolean;
  /** cars: model, paint 0 to 9, lights. people: figure, what they do */ model?: string; tint?: number; braking?: boolean; ind?: -1 | 0 | 1; blink?: boolean; clip?: string; figure?: number; v?: number;
  /** words on it */ text?: string; hue?: string;
  /** sits on the car of the player: metres ahead, to the left and up */ ride?: { a: number; l: number; u: number };
  /** as solid as a car or a wall */ solid?: { l: number; w: number }; /** falls over when touched, does not stop a car */ light?: boolean; /** knocked over: the way it fell */ fell?: number; hits: number;
  /** numbers for the drawing of this kind */ n: Record<string, number>;
}
/** The bar of a caper. layers = lean of each floor of the cake, a and b = two dots on a line. */
export interface Meter { kind: 'cake' | 'mood' | 'drama' | 'signal' | 'eyes' | 'lamp' | 'food' | 'race' | 'gap' | 'sun' | 'frame' | 'hush' | 'feet' | 'shine' | 'nerve'; label: T3; v: number; layers?: number[]; a?: number; b?: number; marks?: T3[] }
export interface Goal { x: number; y: number; r: number; name: T3; /** with a route line on the roads */ way: boolean; /** a post in the street */ post: boolean }
export interface Choice { q: T3; list: T3[]; /** seconds to choose, the first one counts after that */ left: number; of: number }
/** The camera looks at a place instead of following the car. az, el in radians, relative to the heading h. */
export interface View { x: number; y: number; z: number; h: number; az: number; el: number; dist: number; turn?: number }
export interface Over { won: boolean; stars: 0 | 1 | 2 | 3; bonus: boolean; /** the last word */ line: T3; who: string; /** title on the picture */ title: T3 }
