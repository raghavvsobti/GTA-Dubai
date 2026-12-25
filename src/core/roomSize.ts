import type { RoomId } from '../game/story/types';

/** Inner size of the rooms with a model: width (east), depth (north) and height in metres. The build writes these numbers into the models, and tests/rooms.test.ts compares both. */
export const ROOM_SIZE: Partial<Record<RoomId, [number, number, number]>> = {
};
