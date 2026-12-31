import type { Settings } from './api';

/** Keep the existing physics flag in sync when importing old profiles. */
export function steeringPrefs(v: Partial<Settings>, defaults: Settings) {
  const mode = v.steeringMode;
  const steeringMode = mode === 'arcade' || mode === 'balanced' || mode === 'simulation'
    ? mode : v.assists?.simulation === true ? 'simulation' : defaults.steeringMode;
  const speed = v.steerSensitivity;
  return {
    steeringMode,
    laneAssist: v.laneAssist === true,
    steerSensitivity: typeof speed === 'number' && Number.isFinite(speed) ? Math.min(2, Math.max(.3, speed)) : defaults.steerSensitivity,
    assists: { ...defaults.assists, ...v.assists, simulation: steeringMode === 'simulation' },
  };
}
