/** Parts that every start loads a moment after the first picture: finished models, far city, outlines and the facades of the landmarks. They are one file of the build, so ask for them with again(() => import('./city')) and not one by one. */
import type { SightGroup } from './models/landmarks';

export { blendLibrary } from './blend';
export { farTerrain } from './far';
export { skylineMaterial } from './skylineMat';
export { Marks } from '../core/marks';
export { loadProps, propMaterial } from './models/loadProps';
/** Facades and moving parts by the name of their file. */
export const groups = import.meta.glob<SightGroup>('./models/sights/*.ts', { eager: true, import: 'default' });
