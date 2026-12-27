/** The stations of the car radio. All music is made by the game itself while you drive. */
export const STATIONS = ['off', 'oud', 'night', 'calm', 'talk'] as const;
export type Station = typeof STATIONS[number];
/** The word of each station in src/ui/play/words.ts. */
export const STATION_NAME = { off: 'r_none', oud: 'st_oud', night: 'st_night', calm: 'st_calm', talk: 'st_talk' } as const satisfies Record<Station, string>;
export const isStation = (v: unknown): v is Station => STATIONS.includes(v as Station);
export const nextStation = (s: Station, by: 1 | -1): Station => STATIONS[(STATIONS.indexOf(s) + by + STATIONS.length) % STATIONS.length];
