/** How many pixels the picture has. Numbers only, no DOM, so a test can check every screen. */
export type Resolution = 'auto' | 1080 | 1440 | 2160 | 'native';
export const RESOLUTIONS: readonly Resolution[] = ['auto', 1080, 1440, 2160, 'native'];
type TierName = 'low' | 'medium' | 'high' | 'ultra';
/** Steps of the moving resolution, as a share of the wanted size in each direction. */
export const SCALES = [1, .85, .75, .66, .58, .5] as const;
/** On "auto" a tier draws at most this many lines on the short side: a 4K screen is full from medium up, a 5K screen on ultra. The frame rate then takes pixels away in small steps. */
const LINES: Record<TierName, number> = { low: 1440, medium: 2160, high: 2160, ultra: 1e9 };
/** The canvas never has more lines than this unless the player or the ultra tier asks for all of them: its last pass covers every pixel. */
const CANVAS = 2160;

export interface Drawn {
  /** pixels of the canvas, as the screen shows them */ cw: number; ch: number;
  /** pixels the world is drawn with. The last pass stretches them to the canvas, sharpened. */ w: number; h: number;
  /** pixels of the screen under the canvas */ nw: number; nh: number;
  /** share of the wanted size in each direction, 1 = full */ scale: number;
  /** canvas pixels per CSS pixel, for the renderer */ ratio: number;
}

/** css = size of the canvas in CSS pixels, dpr = device pixels per CSS pixel, want = the setting, scale = the moving resolution (used on "auto" only: a fixed choice is drawn exactly),
 *  stretch = the frame has a last pass of its own. Without one the browser stretches the canvas, so the canvas itself gets the drawn size. */
export function drawSize(css: { w: number; h: number }, dpr: number, want: Resolution, tier: TierName, scale = 1, stretch = true): Drawn {
  const cssW = Math.max(1, css.w), cssH = Math.max(1, css.h), d = dpr > 0 ? dpr : 1, nw = Math.max(1, Math.round(cssW * d)), nh = Math.max(1, Math.round(cssH * d)), short = Math.min(nw, nh);
  const lines = want === 'native' ? 1e9 : want === 'auto' ? LINES[tier] : want, k = Math.min(1, lines / short), s = want === 'auto' ? Math.min(1, Math.max(.25, scale)) : 1;
  const even = (v: number) => Math.max(2, Math.round(v / 2) * 2), full = k * s > .999, w = full ? nw : even(nw * k * s), h = full ? nh : even(nh * k * s);
  const c = stretch ? Math.min(1, Math.max(lines, want === 'native' || tier === 'ultra' && want === 'auto' ? 1e9 : CANVAS) / short) : k * s, cw = c > .999 ? nw : even(nw * c), ch = c > .999 ? nh : even(nh * c);
  return { cw, ch, w: Math.min(w, cw), h: Math.min(h, ch), nw, nh, scale: s, ratio: cw / cssW };
}
/** "3840 x 2160" */
export const sizeText = (d: { w: number; h: number }) => `${d.w} x ${d.h}`;
