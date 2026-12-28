import type { RoomId } from '../game/story/types';

/** Inner size of the rooms with a model: width (east), depth (north) and height in metres. The build writes these numbers into the models, and tests/rooms.test.ts compares both. */
export const ROOM_SIZE: Partial<Record<RoomId | 'dhow' | 'skydeck' | 'beachclub', [number, number, number]>> = {
  // the papers: medical centre and identity service centre (pipeline/blender/rooms_medical.py)
  'medical-hall': [14, 9, 3.4], 'blood-room': [4, 3.9, 2.7], 'xray-room': [4.1, 3.5, 2.9], 'id-counter': [8, 6.6, 3.2],
  // the homes, from small to large (pipeline/blender/rooms_homes.py)
  partition: [2.1, 2.6, 2.78], studio: [5, 7.6, 2.8], onebed: [8.2, 7.9, 2.85], twobed: [11.6, 10, 3], penthouse: [12, 10, 6.1],
  // the evenings out: the club, the camp in the dunes, and three decks that stand in the living city (src/render/outings/terrace.ts)
  club: [16, 12, 4.4], camp: [60, 60, 26], dhow: [120, 120, 63.3], skydeck: [16, 11.5, 4.6], beachclub: [120, 120, 60],
};
