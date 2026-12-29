import type { PlacePoint } from '../game/api';
import { useStore, useUi } from './ctx';

export const photoOf = (n: number) => `./assets/sights/${String(n).padStart(3, '0')}.webp`;
/** Pictures that stand for a part of the game, not for one place. */
export const ART = { firstCity: './assets/cover/first-city.webp', firstStory: './assets/cover/first-story.webp', firstGang: './assets/cover/first-gang.webp', dayOne: './assets/cover/story.webp', race: './assets/cover/race.webp', /** the same from the other side, for words that stand on the right */ dayOneRtl: './assets/cover/story-rtl.webp', raceRtl: './assets/cover/race-rtl.webp', gang: './assets/cover/gang.webp', drive: photoOf(21), story: photoOf(31), daily: photoOf(10), track: photoOf(99), garage: photoOf(80), life: './assets/outings/safari.webp', places: photoOf(1), homes: photoOf(23), out: './assets/outings/club.webp', showroom: photoOf(20), progress: photoOf(5), free: photoOf(73), explore: photoOf(23), map: photoOf(6), missions: photoOf(15), commute: photoOf(20), school: photoOf(22) } as const;

type Spot = Pick<PlacePoint, 'x' | 'y'>;
/** The photo of the well known place next to a point. Farther than 4 km there is none. */
export function usePhotos() {
  const { api } = useUi(), list = useStore(api.sights.list);
  return (p: Spot | null | undefined, other: string = ART.free) => {
    if (!p) return other; let best = 4000, n = 0; for (const s of list) { const d = Math.max(0, Math.hypot(s.x - p.x, s.y - p.y) - s.r); if (d < best) { best = d; n = s.n; } } return n ? photoOf(n) : other;
  };
}
