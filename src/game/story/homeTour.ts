/** Only the authored home cameras. Dialogue closeups and story actions are never exposed. */
const views = ['a', 'd', 'bed', 'pool'] as const;
export type HomeView = typeof views[number];
export type HomePose = 'home-sit' | 'home-stand';
export interface HomeTour {
  views: HomeView[];
  pose: HomePose | null;
  choose(view: HomeView): boolean;
  move(pose: HomePose): boolean;
}

export function homeTour(
  available: { has(key: string): boolean },
  paths: readonly { who: string; step: string }[],
  initial: HomePose | null,
  live: () => boolean,
  aim: (view: HomeView) => void,
  act: (pose: HomePose) => void,
): HomeTour {
  const allowed = views.filter(view => available.has(view));
  const pose = initial && ['home-sit', 'home-stand'].every(step => paths.some(p => p.who === 'hero' && p.step === step)) ? initial : null;
  return {
    views: allowed, pose,
    choose(view) {
      if (!live() || !allowed.includes(view)) return false;
      aim(view);
      return true;
    },
    move(next) {
      if (!live() || !pose || (next !== 'home-sit' && next !== 'home-stand')) return false;
      act(next);
      return true;
    },
  };
}
