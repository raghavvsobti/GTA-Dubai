/** Art direction in projected world metres. These are neighbourhood footprints,
 * never administrative, navigation or collision boundaries. Test the location
 * of the prop, not the camera, so changing tiles cannot recolour a street. */
export const dress = {
  city:     { cloth: [0x24513a, 0x6b2226, 0x23395a, 0xbfae8a, 0x9a5a33, 0x3a3a3d, 0x2f6a6a, 0x8a6f2f], cool: .38, bloom: .50, stripe: 0 },
  karama:   { cloth: [0x207060, 0xa7332c, 0x30588b, 0xd09a50, 0x822947, 0x296351, 0x16747b, 0xd6b88c], cool: .27, bloom: .35, stripe: .52 },
  museum:   { cloth: [0x2d424d, 0xc6c9c6, 0x415d63, 0x84949d], cool: .82, bloom: .14, stripe: 0 },
  downtown: { cloth: [0x35363a, 0xd5c8ad, 0x6e5846, 0x225053], cool: .13, bloom: .83, stripe: 0 },
};
export type District = keyof typeof dress;
export function districtAt(x: number, y: number): District {
  if (y > -1450 && y < 1100 && (x / 1450) ** 2 + ((y + 130) / 1260) ** 2 < 1) return 'karama';
  if (y < -2200 && y > -4100 && ((x + 1850) / 870) ** 2 + ((y + 3120) / 950) ** 2 < 1) return 'museum';
  if (y < -4250 && y > -7030 && ((x + 2350) / 1520) ** 2 + ((y + 5640) / 1390) ** 2 < 1) return 'downtown';
  return 'city';
}
export function bloomsAt(x: number, y: number, seed: number) {
  return seed >= 1 - dress[districtAt(x, y)].bloom;
}
export function clothIndex(district: District, seed: number) {
  const count = dress[district].cloth.length;
  // A seed very close to one can round up when stored in the tile Float32Array.
  return Math.min(count - 1, Math.floor(seed * count));
}
