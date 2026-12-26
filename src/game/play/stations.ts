/** The stations of the car radio. All music is made by the game itself while you drive. */
export const STATIONS = ['off', 'oud', 'night', 'calm', 'talk'] as const;
export type Station = typeof STATIONS[number];
export const isStation = (v: unknown): v is Station => STATIONS.includes(v as Station);
export const nextStation = (s: Station, by: 1 | -1): Station => STATIONS[(STATIONS.indexOf(s) + by + STATIONS.length) % STATIONS.length];
