import { expect, it } from 'vitest';
import { homeTour } from '../src/game/story/homeTour';

const paths = ['home-sit', 'home-stand'].map(step => ({ who: 'hero', step }));

it('shows only authored tour views, including the wide view for resetting a drag', () => {
  const calls: string[] = [];
  const tour = homeTour(new Set(['a', 'b', 'c', 'bed', 'medical']), paths, null, () => true, view => calls.push(view), action => calls.push(action));
  expect(tour.views).toEqual(['a', 'bed']);
  expect(tour.choose('pool')).toBe(false);
  expect(tour.choose('bed')).toBe(true);
  expect(tour.choose('a')).toBe(true);
  expect(tour.pose).toBe(null);
  expect(tour.move('home-sit')).toBe(false);
  expect(calls).toEqual(['bed', 'a']);
});

it('allows a resident to move and ignores stale controls once the home changes', () => {
  let live = true;
  const calls: string[] = [];
  const tour = homeTour(new Set(['a', 'd', 'pool']), paths, 'home-stand', () => live, view => calls.push(view), action => calls.push(action));
  expect(tour.pose).toBe('home-stand');
  expect(tour.move('home-sit')).toBe(true);
  expect(tour.choose('d')).toBe(true);
  live = false;
  expect(tour.move('home-stand')).toBe(false);
  expect(tour.choose('pool')).toBe(false);
  expect(calls).toEqual(['home-sit', 'd']);
});

it('does not offer a pose toggle when a room lacks one of the hero paths', () => {
  const tour = homeTour(new Set(['a']), [paths[0], { who: 'friend', step: 'home-stand' }], 'home-sit', () => true, () => {}, () => {});
  expect(tour.pose).toBe(null);
  expect(tour.move('home-stand')).toBe(false);
});
