import type { Edge } from './types';
/** Whether a road shows lane paint. The renderer and the rules engine must agree. */
export const paints = (e: Edge) => e.cls <= 4 || (e.cls <= 7 && !(e.cf & 1) && e.lf + e.lb > 1);
