import { createContext } from 'preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import type { GameApi, Hud, InputKind, Lang, Mission, PlacePoint, Screen, Settings } from '../game/api';
import type { Store } from '../core/store';
import { dict, missionText, placeName, t, tx, type Key, type Params } from './i18n';
import { formatter, type Formatter } from './format';

export interface UiCtx {
  api: GameApi; lang: Lang; settings: Settings; fmt: Formatter; input: InputKind;
  tr(key: Key, p?: Params): string;
  /** the same string in the second sign language */ tr2(key: Key, p?: Params): string;
  /** text from the game files, the rules or the server */ tx(s: string): string; mission(m: Mission): ReturnType<typeof missionText>; place(p: PlacePoint): string; /** a district name */ area(name: string): string;
  /** returns to the previous screen */ back(): void;
  /** goes to a screen, with an optional tab to open first */ open(s: Screen, tab?: string): void;
  tab: string; toast(text: string): void;
  /** plays the drive from one mistake, or from the start with -1 */ watch(incident: number): void;
}
export const Ctx = createContext<UiCtx>(null as unknown as UiCtx);
export const useUi = () => useContext(Ctx);

export const makeText = (lang: Lang, api?: GameApi) => ({
  lang, fmt: formatter(lang),
  tr: (key: Key, p?: Params) => t(key, lang, p),
  tr2: (key: Key, p?: Params) => t(key, dict(lang).companion as Lang, p),
  tx: (s: string) => tx(s, lang), mission: (m: Mission) => missionText(m, lang), place: (p: PlacePoint) => placeName(p, lang), area: (n: string) => tx(api?.districtName(n) ?? n, lang),
});

export function useStore<T>(s: Store<T>): T {
  const [v, set] = useState(() => s.value);
  useEffect(() => { set(() => s.value); return s.subscribe(x => set(() => x)); }, [s]);
  return v;
}

/** One animation loop shared by every HUD part. */
const ticks = new Set<(now: number) => void>(); let running = false;
const loop = (now: number) => { if (!ticks.size) { running = false; return; } for (const f of ticks) f(now); requestAnimationFrame(loop); };
export function onFrame(f: (now: number) => void) {
  ticks.add(f); if (!running) { running = true; requestAnimationFrame(loop); }
  return () => { ticks.delete(f); };
}
export function useFrame(f: (now: number) => void, deps: unknown[] = []) {
  const cur = useRef(f); cur.current = f;
  useEffect(() => onFrame(now => cur.current(now)), deps);
}

/** Reads the HUD every frame and renders again only when the picked value changes. */
export function useHud<T extends string | number | boolean>(pick: (h: Hud) => T): T {
  const { api } = useUi(), cur = useRef(pick); cur.current = pick;
  const [v, set] = useState(() => pick(api.hud)), last = useRef(v);
  useEffect(() => onFrame(() => { const n = cur.current(api.hud); if (n !== last.current) { last.current = n; set(() => n); } }), [api]);
  return v;
}

const twins = new WeakMap<object, Map<string, string>>();
/** Splits a road name into the player's language and the other sign language. Some mapped roads carry only one of them. A name with several translations gets none, so no sign shows a wrong road. */
export function useRoadNames(): (road: string) => [name: string, second: string] {
  const { api, lang } = useUi(), g = api.graph;
  let m = g ? twins.get(g) : undefined;
  if (g && !m) { m = new Map(); const pair = (a: string, b: string) => { m!.set(a, m!.has(a) && m!.get(a) !== b ? '' : b); }; for (const [en, ar] of g.names) if (en && ar) { pair(en, ar); pair(ar, en); } twins.set(g, m); }
  return road => { const other = m?.get(road) ?? '', arabic = /[\u0600-\u06ff]/.test(road); return other && arabic !== (lang === 'ar') ? [other, road] : [road, other]; };
}

/** Active input device. Auto follows the last device the player touched. */
export function useInput(setting: Settings['input']): InputKind {
  const [auto, set] = useState<InputKind>(() => matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard');
  useEffect(() => {
    const key = () => set('keyboard'), pad = () => set('gamepad'), touch = (e: PointerEvent) => { if (e.pointerType === 'touch') set('touch'); };
    addEventListener('keydown', key); addEventListener('gamepadconnected', pad); addEventListener('pointerdown', touch, true);
    return () => { removeEventListener('keydown', key); removeEventListener('gamepadconnected', pad); removeEventListener('pointerdown', touch, true); };
  }, []);
  return setting === 'auto' ? auto : setting;
}

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null), [size, set] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const o = new ResizeObserver(() => set({ w: el.clientWidth, h: el.clientHeight })); o.observe(el); return () => o.disconnect();
  }, []);
  return [ref, size] as const;
}
