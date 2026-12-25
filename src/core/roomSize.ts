import type { RoomId } from '../game/story/types';

/** Inner size of the rooms with a model: width (east), depth (north) and height in metres. The build writes these numbers into the models, and tests/rooms.test.ts compares both. */
export const ROOM_SIZE: Partial<Record<RoomId | 'dhow' | 'skydeck' | 'beachclub', [number, number, number]>> = {
  // the evenings out: the club, the camp in the dunes, and three decks that stand in the living city (src/render/outings/terrace.ts)
  club: [16, 12, 4.4], camp: [60, 60, 26], dhow: [120, 120, 63.3], skydeck: [16, 11.5, 4.6], beachclub: [120, 120, 60],
};
