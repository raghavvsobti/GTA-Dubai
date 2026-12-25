/** What moves in the rooms: screens, lamps, signs. One small function per room, called once when the room opens. */
import type { RoomId } from '../game/story/types';
import { camp, club } from './outings/roomLights';
import type { Room } from './rooms';
import { bloodRoom, idCounter, medicalHall, xrayRoom } from './roomsMedical';

export interface RoomScript { act?(step: string): void; step?(dt: number): void; close?(): void }
export const ROOM_ACTS: Partial<Record<RoomId, (r: Room) => RoomScript>> = { club, camp, 'medical-hall': medicalHall, 'blood-room': bloodRoom, 'xray-room': xrayRoom, 'id-counter': idCounter };
