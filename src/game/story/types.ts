/** The story of an Indian expat who lands in Dubai and earns a driving licence. Shared by the engine, the script, the interface and the 3D cast. */
import type { Lang, PlacePoint } from '../api';

export type Text = Record<Lang, string>;
/** hero = the player. friend = Arjun, who has lived here for six years. flatmate = Joel, who sleeps behind the thin wall. guide = Saif, who drives in the desert. system = a text without a sender, such as an SMS from an authority in the game. */
export type Who = 'hero' | 'friend' | 'hr' | 'agent' | 'instructor' | 'examiner' | 'clerk' | 'driver' | 'family' | 'flatmate' | 'guide' | 'system';
export type Licence = 'none' | 'learner' | 'full';
export type Pose = 'stand' | 'talk' | 'listen' | 'phone' | 'text' | 'wave' | 'walk' | 'sit' | 'clipboard' | 'handshake' | 'luggage' | 'cheer'
  /** only in the club, the camp and on an outing: clips of public/assets/models/outings_clips.bin */ | 'floor' | 'floortalk' | 'cup' | 'pour' | 'photo' | 'bar' | 'dj' | 'dance1' | 'dance2' | 'dance3' | 'dance4' | 'crouch' | 'saddle' | 'lounge';

/** How the player looks. Every combination is free. */
export interface Look { body: 'a' | 'b'; skin: 0 | 1 | 2 | 3 | 4 | 5; hair: 0 | 1 | 2 | 3 | 4 | 5; hairColour: 0 | 1 | 2 | 3; beard: 0 | 1 | 2; outfit: 0 | 1 | 2 | 3 | 4 | 5; colour: 0 | 1 | 2 | 3 | 4 | 5; glasses: boolean }
export const LOOK: Look = { body: 'a', skin: 3, hair: 1, hairColour: 0, beard: 1, outfit: 0, colour: 1, glasses: false };

/** One spoken or written line. photo names a document or picture that the sender attaches. {name} becomes the player's name. */
export interface Line { who: Who; text: Text; photo?: 'visa' | 'eid' | 'contract' | 'keys' | 'eye' | 'theory' | 'learner' | 'licence' | 'car' | 'map' }

/** Rooms with a 3D model, docs/EXPAT_LIFE.md. */
export type RoomId = 'medical-hall' | 'blood-room' | 'xray-room' | 'id-counter' | 'partition' | 'studio' | 'onebed' | 'twobed' | 'penthouse' | 'club' | 'camp';
/** Places of an outing with their own stage in the open city or in the desert, src/render/outings. The lines of 'dune-ride' go on by themselves. */
export type LiveId = 'dune-edge' | 'dune-ride' | 'dune-crest' | 'camp' | 'camel' | 'dhow' | 'skydeck' | 'beachclub';
/** One thing the player does with the hands. press = one tap, hold = keep pressed for `sec` seconds, fingers = four fingers, then the thumb, look = hold still for a photo, sign = a signature. Every step also works with one tap or one key. */
export interface Step { id: string; do: 'press' | 'hold' | 'fingers' | 'look' | 'sign'; sec?: number; /** what to do, on the button */ text: Text; /** what the person in the room says before it */ say?: Line; /** what they say after it */ after?: Line }

interface Base {
  id: string; chapter: string; /** story day, 1 = the day you land */ day: number;
  title: Text; /** what the player has to do now, one short sentence */ goal: Text;
  /** money that comes in (positive) or goes out (negative) when the beat is done, in AED */ money?: number;
  /** a document the player owns after this beat */ gives?: 'visa' | 'eid' | 'contract' | 'learner' | 'licence' | 'car';
  /** A month ends here: the wage comes in, the rent of the home and the living costs go out. src/game/life.ts counts them. A name stands for the month of a part that left the script: who was paid there is not paid again. */ month?: boolean | string;
  /** The beat plays only when the player chose one of these options in an earlier choice. */ when?: { choice: string; is: string[] };
  /** What the player has from now on, in a few words: a car, a home, a place to go. The interface shows it when the beat is done. */ opens?: Text;
}
/** A person in a 3D scene. right and ahead are metres from the spot, turn is in degrees from the heading of the spot. */
export interface CastMember { who: Who | 'extra'; pose: Pose; right: number; ahead: number; turn: number; /** look of an extra, any number */ seed?: number }
export interface Spot { x: number; y: number; /** heading in radians, counter-clockwise from east */ h: number }

export type Beat = Base & (
  /** Black card between two parts of the story, such as "One month later". */
  | { t: 'card'; text: Text }
  /** People talk at a real place in the 3D city. */
  | { t: 'scene'; at: PlacePoint; spot?: Spot; /** plays inside this room, not on the street */ room?: RoomId; /** plays in this place with its own stage, not on the street */ live?: LiveId; hour: number; cast: CastMember[]; lines: Line[] }
  /** A scene in a room with things to do. The beat is done after the last step. */
  | { t: 'task'; at: PlacePoint; /** room or live says where */ room?: RoomId; live?: LiveId; hour: number; cast: CastMember[]; steps: Step[] }
  /** The phone rings. The player answers and hears the lines. */
  | { t: 'call'; from: Who; lines: Line[] }
  /** A chat on the phone. */
  | { t: 'chat'; from: Who; lines: Line[] }
  /** The player decides. Options that change the game carry an effect. */
  | { t: 'choice'; from: Who; ask: Text; options: { id: string; text: Text; note?: Text; money?: number; /** a home to rent, from HOMES in src/game/life.ts. Its first month and deposit are in money */ home?: string; reply?: Line[] }[] }
  /** Somebody else drives and the player looks out of the window. lines play along the way. */
  | { t: 'ride'; mission: string; lines: Line[] }
  /** The player drives. pass = lowest score that counts, 0 = arriving is enough. lines play along the way as a call or as the voice of the person beside you. */
  | { t: 'drive'; mission: string; pass: number; exam?: 'road'; lines?: Line[]; /** shown after a failed try */ retry?: Text; /** A look ahead: the hero drives the own car, long after the licence. Every end counts and nothing is scored. */ ahead?: true; /** A stretch over the sand behind the guide, off the roads: his car leads, there is no route, nothing is scored and the part ends where he stops. Only after the licence. */ sand?: true; /** A car somebody lends for this drive, by its id. It goes back after the drive and leaves no wear on the car of the hero. Only after the licence. */ car?: string; /** A small thing on the way: the route leads past it and the car stands there for a moment. Nothing is won, the drive passes without it. Only after the licence. */ stop?: { kind: 'fuel' | 'photo' | 'parcel'; x: number; y: number; hint: Text; done: Text } }
  /** The theory test: practice, or the test that counts. */
  | { t: 'theory'; kind: 'practice' | 'test' }
  /** Manoeuvres in the training yard. test = no help, all in a row, one failed manoeuvre ends it. */
  | { t: 'yard'; tasks: YardTask[]; test: boolean; /** the voice beside you, by the clock */ lines?: Line[]; /** a paid shift in a closed yard: the pay follows the care, src/game/shifts.ts */ job?: import('../shifts').Job }
);
export type BeatType = Beat['t'];
export type YardTask = 'parallel' | 'garage' | 'angle' | 'hill' | 'brake';

export interface Chapter { id: string; title: Text; place: Text }
/** moved: id of a beat that left the script -> id of the beat where such a save goes on. */
export interface Script { chapters: Chapter[]; beats: Beat[]; moved?: Record<string, string> }

/** What the save file keeps. */
export interface StoryState {
  v: 1; /** id of the beat that waits for the player, '' when the story is over */ beat: string; licence: Licence; look: Look;
  /** beat id -> real date it was done */ done: Record<string, string>;
  /** beat id -> chosen option */ choices: Record<string, string>;
  /** beats with messages the player has not opened */ unread: string[];
  tests: { theory: TestScore; yard: TestScore; road: TestScore };
  /** kilometres and minutes with the instructor */ lessons: { km: number; min: number };
}
export interface TestScore { tries: number; best: number; passed: boolean }

/** What the interface sees. */
export interface StoryView {
  /** null = the player skipped the story and has a licence */ state: StoryState | null;
  beat: Beat | null; chapter: Chapter | null; /** 0..1 */ progress: number;
  /** line on show in a scene or a running call, -1 before the first. In a task the number of the step that waits */ line: number;
  /** the hands of the player did the waiting step of a task, next() goes on */ acted: boolean;
  /** id of the outing that plays, '' in the story */ visit: string;
  /** the last try of the waiting drive, yard run or test did not count */ failed: boolean;
  /** a call that rings or runs, also during a drive */ call: null | { from: Who; ringing: boolean; line: Line | null };
  /** What the part that ended last brought: money in AED (0 = none), a document, and what is open now. The goal of `beat` is the next step. null before the first part ends. */
  won: null | { beat: string; money: number; gives?: Base['gives']; opens: Text | null };
}
export interface StoryApi {
  readonly script: Script;
  /** Starts the story for a new player. */ begin(look: Look): void;
  /** Leaves the story: full licence, all missions. */ skip(): void;
  setLook(look: Look): void;
  /** Plays the waiting beat: opens the scene, the call, the test or the drive. */ play(): Promise<void>;
  /** Next line of a scene, call or chat. After the last line the beat is done. */ next(): void;
  /** The step of a task that waits for the player. */ step(): Step | null;
  /** The player starts to do a step. The room answers with its machine. next() goes on to the following step. */ act(step: string): void;
  /** Goes to the end of a scene or a task at once. */ skipScene(): void;
  /** One press ends the waiting scene, task, call, chat or card. A choice stays open: the player decides. */ skipTalk(): void;
  answer(): void; hangUp(): void;
  choose(option: string): void;
  /** The result of the theory test, 0..100. */ theory(score: number, passed: boolean): void;
  read(beat: string): void;
}
