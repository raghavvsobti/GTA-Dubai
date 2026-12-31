import { it, expect } from 'vitest';
import { defaultSettings } from '../src/game/save';
import { steeringPrefs } from '../src/game/steeringPrefs';

it('keeps lane assistance opt-in and respects old simulation saves', () => {
  const d = defaultSettings();
  expect(d.steeringMode).toBe('balanced');
  expect(d.laneAssist).toBe(false);
  expect(steeringPrefs({ assists: { ...d.assists, simulation: true } }, d).steeringMode).toBe('simulation');
});

it('keeps handling and physics consistent without losing the other controls', () => {
  const d = defaultSettings();
  const p = steeringPrefs({ steeringMode: 'arcade', laneAssist: true, steerSensitivity: 1.2, assists: { ...d.assists, simulation: true, abs: false } }, d);
  expect(p.assists.simulation).toBe(false);
  expect(p.assists.abs).toBe(false);
  expect(p.laneAssist).toBe(true);
  expect(p.steerSensitivity).toBe(1.2);
  expect(steeringPrefs({ steeringMode: 'simulation' }, d).assists.simulation).toBe(true);
});

it('bounds sensitivity on import', () => {
  const d = defaultSettings();
  expect(steeringPrefs({ steerSensitivity: 0 }, d).steerSensitivity).toBe(.3);
  expect(steeringPrefs({ steerSensitivity: 4 }, d).steerSensitivity).toBe(2);
  expect(steeringPrefs({ steerSensitivity: NaN }, d).steerSensitivity).toBe(1);
});
